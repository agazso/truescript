import { Console, Effect, FileSystem, Number, String } from '@truescript/runtime';

export type Employee = { id: number; name: string; salary: number; department: string };

export type ParseResult = { success: boolean; employee: Employee; errorMessage: string; errorLine: number };

export const parseSuccess = (id: number, name: string, salary: number, department: string): ParseResult => {
  return { success: true, employee: { id: id, name: name, salary: salary, department: department }, errorMessage: "", errorLine: 0 };
};

export const parseFailure = (line: number, message: string): ParseResult => {
  return { success: false, employee: { id: 0, name: "", salary: 0, department: "" }, errorMessage: message, errorLine: line };
};

export const parseFields = (idStr: string, name: string, salaryStr: string, department: string, lineNum: number): ParseResult => {
  if ((idStr === "")) {
    return parseFailure(lineNum, "Missing or empty ID field");
  }
  if ((name === "")) {
    return parseFailure(lineNum, "Name cannot be empty");
  }
  if ((salaryStr === "")) {
    return parseFailure(lineNum, "Missing or empty salary field");
  }
  if ((department === "")) {
    return parseFailure(lineNum, "Department cannot be empty");
  }
  const idResult = Number.parseInt(idStr);
  if ((idResult._tag === "Err")) {
    return parseFailure(lineNum, ("Invalid ID: " + idStr));
  }
  const id = idResult.value;
  const salaryResult = Number.parseInt(salaryStr);
  if ((salaryResult._tag === "Err")) {
    return parseFailure(lineNum, ("Invalid salary: " + salaryStr));
  }
  const salary = salaryResult.value;
  if ((salary <= 0)) {
    return parseFailure(lineNum, "Salary must be positive");
  }
  return parseSuccess(id, name, salary, department);
};

export const parseLine = (line: string, lineNum: number): ParseResult => {
  const fields = line.split(",");
  if ((fields.length < 4)) {
    return parseFailure(lineNum, "Invalid CSV format - missing fields");
  }
  const idStr = String.fromOrEmpty(fields[0]);
  const name = String.fromOrEmpty(fields[1]);
  const salaryStr = String.fromOrEmpty(fields[2]);
  const department = String.fromOrEmpty(fields[3]);
  return parseFields(idStr, name, salaryStr, department, lineNum);
};

export const formatResult = (result: ParseResult): string => {
  if (result.success) {
    const emp = result.employee;
    return ((((((("  OK: #" + String.from(emp.id)) + " ") + emp.name) + " | ") + emp.department) + " | $") + String.from(emp.salary));
  }
  return ((("  ERROR (line " + String.from(result.errorLine)) + "): ") + result.errorMessage);
};

export const processFields = (idStr: string, name: string, salaryStr: string, department: string, lineNum: number): Effect<ParseResult> =>
  Effect.gen(function* () {
    const result = parseFields(idStr, name, salaryStr, department, lineNum);
    yield* Console.log(formatResult(result));
    return result;
  });

export const processLine = (line: string, lineNum: number): Effect<ParseResult> =>
  Effect.gen(function* () {
    const result = parseLine(line, lineNum);
    yield* Console.log(formatResult(result));
    return result;
  });

export const main = (): Effect<undefined> =>
  Effect.gen(function* () {
    yield* Console.log("=== CSV Parser Demo ===");
    yield* Console.log("Demonstrates file reading and error handling in Truescript");
    yield* Console.log("");
    yield* Console.log("Reading employees.csv...");
    const csvContent = yield* FileSystem.readFile("examples/employees.csv");
    const lines = csvContent.split("\n");
    yield* Console.log("Processing CSV data...");
    yield* Console.log("");
    yield* Console.log("=== Row-by-Row Results ===");
    let successCount = 0;
    let errorCount = 0;
    let totalSalary = 0;
    let lineNum = 1;
    for (const line of lines) {
      if (((lineNum === 1) || (line === ""))) {
        lineNum = (lineNum + 1);
      } else {
        const result = yield* processLine(line, lineNum);
        if (result.success) {
          successCount = (successCount + 1);
          totalSalary = (totalSalary + result.employee.salary);
        } else {
          errorCount = (errorCount + 1);
        }
        lineNum = (lineNum + 1);
      }
    }
    yield* Console.log("");
    yield* Console.log("=== Summary ===");
    yield* Console.log(("  Successfully parsed: " + String.from(successCount)));
    yield* Console.log(("  Errors: " + String.from(errorCount)));
    if ((successCount > 0)) {
      const avgSalary = (totalSalary / successCount);
      yield* Console.log(("  Total salary: $" + String.from(totalSalary)));
      yield* Console.log(("  Average salary: $" + String.from(avgSalary)));
    }
    yield* Console.log("");
    yield* Console.log("Done!");
    return undefined;
  });
