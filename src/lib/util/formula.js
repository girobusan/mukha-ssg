const acorn = require("acorn");
const vm = require("node:vm");

const BINARY_OPERATORS = new Set([
  "+",
  "-",
  "*",
  "/",
  "%",
  "**",
  "<",
  "<=",
  ">",
  ">=",
  "==",
  "===",
  "!=",
  "!==",
]);
const LOGICAL_OPERATORS = new Set(["&&", "||", "??"]);
const UNARY_OPERATORS = new Set(["+", "-", "!"]);
// const MATH_METHODS = new Set(["round", "ceil", "floor", "PI", "pow" , "sqrt"]);
const MATH_METHODS = new Set(
  Object.getOwnPropertyNames(Math), //.filter((name) => name !== "constructor"),
);
const STRING_METHODS = new Set(
  Object.getOwnPropertyNames(String.prototype).filter(
    (name) => name !== "constructor" && name !== "length",
  ),
);
const IDENTIFIER_RX = /^[\p{ID_Start}_$][\p{ID_Continue}$\u200C\u200D]*$/u;

function formulaError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

function propertyName(member) {
  if (!member.computed) {
    return member.property.type === "Identifier"
      ? member.property.name
      : undefined;
  }
  const property = member.property;
  if (
    property.type === "Literal" &&
    (typeof property.value === "string" || typeof property.value === "number")
  ) {
    return String(property.value);
  }
  return undefined;
}

function validateRowMember(member, columns) {
  if (!(member.object.type === "Identifier" && member.object.name === "row")) {
    throw formulaError(
      "FORMULA_UNSUPPORTED",
      `Unsupported property access: ${propertyName(member) || "?"}`,
    );
  }
  const key = propertyName(member);
  if (key === undefined || !columns.has(key)) {
    throw formulaError("FORMULA_COLUMN", `Unknown column: "${key || "?"}"`);
  }
}

function validateCall(call, columns) {
  const callee = call.callee;
  if (callee.type !== "MemberExpression") {
    throw formulaError("FORMULA_UNSUPPORTED", "Only method calls are allowed");
  }
  const name = propertyName(callee);
  if (name === undefined) {
    throw formulaError("FORMULA_UNSUPPORTED", "Unsupported method call");
  }
  const isMath =
    callee.object.type === "Identifier" && callee.object.name === "Math";
  if (isMath) {
    if (!MATH_METHODS.has(name)) {
      throw formulaError(
        "FORMULA_UNSUPPORTED",
        `Method Math.${name} is not allowed`,
      );
    }
  } else {
    if (!STRING_METHODS.has(name)) {
      throw formulaError(
        "FORMULA_UNSUPPORTED",
        `Method "${name}" is not allowed`,
      );
    }
    validateExpression(callee.object, columns);
  }
  call.arguments.forEach((arg) => validateExpression(arg, columns));
}

function validateExpression(node, columns) {
  switch (node.type) {
    case "Literal":
      if (node.bigint) {
        throw formulaError("FORMULA_UNSUPPORTED", "BigInt is not supported");
      }
      return;
    case "Identifier":
      if (node.name === "row") {
        throw formulaError(
          "FORMULA_UNSUPPORTED",
          '"row" can only be used for field access',
        );
      }
      if (node.name === "Math") {
        throw formulaError(
          "FORMULA_UNSUPPORTED",
          '"Math" can only be used as Math.round(...)',
        );
      }
      if (node.name.startsWith("$")) {
        const column = node.name.slice(1);
        if (columns.has(column)) return;
        if (columns.has(node.name)) {
          throw formulaError(
            "FORMULA_COLUMN",
            `Use "$${node.name}" to access column "${node.name}"`,
          );
        }
        throw formulaError("FORMULA_COLUMN", `Unknown column: "${column}"`);
      }
      if (columns.has(node.name)) {
        throw formulaError(
          "FORMULA_COLUMN",
          `Column references must be prefixed with "$": "$${node.name}"`,
        );
      }
      throw formulaError("FORMULA_COLUMN", `Unknown column: "${node.name}"`);
    case "UnaryExpression":
      if (!UNARY_OPERATORS.has(node.operator)) {
        throw formulaError(
          "FORMULA_UNSUPPORTED",
          `Unary operator "${node.operator}" is not allowed`,
        );
      }
      validateExpression(node.argument, columns);
      return;
    case "BinaryExpression":
      if (!BINARY_OPERATORS.has(node.operator)) {
        throw formulaError(
          "FORMULA_UNSUPPORTED",
          `Operator "${node.operator}" is not allowed`,
        );
      }
      validateExpression(node.left, columns);
      validateExpression(node.right, columns);
      return;
    case "LogicalExpression":
      if (!LOGICAL_OPERATORS.has(node.operator)) {
        throw formulaError(
          "FORMULA_UNSUPPORTED",
          `Operator "${node.operator}" is not allowed`,
        );
      }
      validateExpression(node.left, columns);
      validateExpression(node.right, columns);
      return;
    case "ConditionalExpression":
      validateExpression(node.test, columns);
      validateExpression(node.consequent, columns);
      validateExpression(node.alternate, columns);
      return;
    case "MemberExpression":
      validateRowMember(node, columns);
      return;
    case "CallExpression":
      validateCall(node, columns);
      return;
    default:
      throw formulaError(
        "FORMULA_UNSUPPORTED",
        `Unsupported formula expression: ${node.type}`,
      );
  }
}

export function compileFormula(formula, columns) {
  if (typeof formula !== "string" || formula.trim() === "") {
    throw formulaError("FORMULA_SYNTAX", "formula must be a non-empty string");
  }
  const source = `(${formula})`;
  let ast;
  try {
    ast = acorn.parse(source, { ecmaVersion: 2020, sourceType: "script" });
  } catch (e) {
    throw formulaError("FORMULA_SYNTAX", `Invalid formula: ${e.message}`);
  }
  if (ast.body.length !== 1 || ast.body[0].type !== "ExpressionStatement") {
    throw formulaError(
      "FORMULA_SYNTAX",
      "formula must contain a single expression",
    );
  }

  const columnNames = new Set(columns.map((name) => String(name)));
  validateExpression(ast.body[0].expression, columnNames);

  const script = new vm.Script(source, { filename: "data-formula" });
  const context = vm.createContext({});
  const variables = Array.from(columnNames)
    .map((name) => [`$${name}`, name])
    .filter(([variable]) => IDENTIFIER_RX.test(variable));

  return function evaluate(row) {
    context.row = row;
    for (const [variable, name] of variables) {
      context[variable] = row[name];
    }
    return script.runInContext(context);
  };
}
