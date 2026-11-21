const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const lessons = require("./c-programming");
const installedGcc = "C:/Program Files/CodeBlocks/MinGW/bin/gcc.exe";
const compiler = process.env.CC || (fs.existsSync(installedGcc) ? installedGcc : "gcc");
const available = spawnSync(compiler, ["--version"], { encoding: "utf8", timeout: 10000 }).status === 0;
const snippets = [
  {
    "index": 1,
    "prompt": "For integer operands, what is 7 / 2?",
    "body": "printf(\"%d\\n\", 7 / 2);",
    "suffix": ""
  },
  {
    "index": 1,
    "prompt": "What is 7 % 2?",
    "body": "printf(\"%d\\n\", 7 % 2);",
    "suffix": ""
  },
  {
    "index": 1,
    "prompt": "What is 7.0 / 2?",
    "body": "printf(\"%.1f\\n\", 7.0 / 2);",
    "suffix": ""
  },
  {
    "index": 1,
    "prompt": "What is 2 + 3 * 4?",
    "body": "printf(\"%d\\n\", 2 + 3 * 4);",
    "suffix": ""
  },
  {
    "index": 1,
    "prompt": "What is (2 + 3) * 4?",
    "body": "printf(\"%d\\n\", (2 + 3) * 4);",
    "suffix": ""
  },
  {
    "index": 1,
    "prompt": "What is the value of 5 == 5?",
    "body": "printf(\"%d\\n\", 5 == 5);",
    "suffix": ""
  },
  {
    "index": 1,
    "prompt": "What is the value of 5 < 2?",
    "body": "printf(\"%d\\n\", 5 < 2);",
    "suffix": ""
  },
  {
    "index": 2,
    "prompt": "How often does for (int i=0; i<=3; i++) run?",
    "body": "int count=0; for (int i=0; i<=3; i++) {count++;} printf(\"%d\\n\", count);",
    "suffix": " times"
  },
  {
    "index": 3,
    "prompt": "What should square(5) return for the practice function?",
    "body": "int value=5; printf(\"%d\\n\", value * value);",
    "suffix": ""
  },
  {
    "index": 4,
    "prompt": "How many char elements are in char name[]=\"Asha\"?",
    "body": "char name[]=\"Asha\"; printf(\"%zu\\n\", sizeof name);",
    "suffix": ""
  },
  {
    "index": 4,
    "prompt": "What is strlen(\"Asha\")?",
    "body": "printf(\"%zu\\n\", strlen(\"Asha\"));",
    "suffix": ""
  },
  {
    "index": 4,
    "prompt": "After int x=5; int *p=&x; *p=7; what is x?",
    "body": "int x=5; int *p=&x; *p=7; printf(\"%d\\n\", x);",
    "suffix": ""
  }
];

test("C worked examples and quiz outputs compile as C11 and match their answers", {skip: !available}, () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "coderz-c-examples-"));
  const source = path.join(directory, "examples.c");
  const executable = path.join(directory, process.platform === "win32" ? "examples.exe" : "examples");
  const environment = {...process.env, PATH: path.dirname(compiler) + path.delimiter + (process.env.PATH || "")};
  const cases = lessons.map(lesson => ({code: lesson.example.code, expected: lesson.expectedOutput}));
  for (const snippet of snippets) {
    const q = lessons[snippet.index].questions.find(q => q.prompt.split("\n")[0] === snippet.prompt);
    assert.ok(q, snippet.prompt);
    cases.push({code: "int main(void) {\n" + snippet.body + "\nreturn 0;\n}\n", expected: q.options[q.correctIndex].replace(snippet.suffix || "\u0000", "") + "\n"});
  }
  // Compile once to avoid repeated slow Windows compiler/antivirus startup.
  const definitions = cases.map((item, index) => item.code.replace(/int main\(void\)/, `static int course_case_${index}(void)`));
  const calls = cases.map((_, index) => `puts("CASE ${index}"); if (course_case_${index}() != 0) return 1;`).join("\n");
  const expected = cases.map((item, index) => `CASE ${index}\n` + item.expected.trimEnd() + "\n").join("");
  try {
    fs.writeFileSync(source, "#include <stdio.h>\n#include <string.h>\n" + definitions.join("\n") + "\nint main(void) {\n" + calls + "\nreturn 0;\n}\n");
    const compiled = spawnSync(compiler, ["-std=c11", "-Wall", "-Wextra", "-Werror", "-pedantic", source, "-o", executable], {encoding:"utf8", timeout:60000, env:environment});
    assert.equal(compiled.status, 0, compiled.stderr || String(compiled.error || "compile failed"));
    const executed = spawnSync(executable, [], {encoding:"utf8", timeout:5000, env:environment});
    assert.equal(executed.status, 0, executed.stderr || String(executed.error || "execution failed"));
    assert.equal(executed.stdout.replaceAll("\r\n", "\n"), expected);
  } finally {
    for (const file of [source, executable]) if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(directory);
  }
});
