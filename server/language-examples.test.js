const {test} = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const {spawnSync} = require("node:child_process");
const installedCpp = "C:/Program Files/CodeBlocks/MinGW/bin/g++.exe";
const cpp = process.env.CXX || (fs.existsSync(installedCpp) ? installedCpp : "g++");
const javac = process.env.JAVAC || "javac";
const java = process.env.JAVA || "java";
const available = (command,arg) => spawnSync(command,[arg],{encoding:"utf8",timeout:10000}).status === 0;
function clean(directory) {
  // Each compiler writes regular files only into this unique test directory.
  for (const name of fs.readdirSync(directory)) {
    const file = path.join(directory,name);
    if (fs.lstatSync(file).isFile()) fs.unlinkSync(file);
  }
  fs.rmdirSync(directory);
}
function checked(command,args,timeout=60000,env=process.env) {
  const result=spawnSync(command,args,{encoding:"utf8",timeout,env});
  assert.equal(result.status,0,result.stderr || String(result.error || "process failed"));
  return result.stdout.replaceAll("\r\n","\n");
}
test("seven C++ worked programs compile as C++17 and match their output",{skip:!available(cpp,"--version")},()=>{
  const lessons=require("./cpp-programming");
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),"coderz-cpp-"));
  const source=path.join(directory,"examples.cpp");
  const executable=path.join(directory,process.platform==="win32"?"examples.exe":"examples");
  const env={...process.env,PATH:path.dirname(cpp)+path.delimiter+(process.env.PATH||"")};
  try {
    const includes=new Set();
    const definitions=lessons.map((lesson,index)=>{
      const code=lesson.example.code.replace(/^#include[^\n]+/gm,line=>{includes.add(line);return "";}).replace(/int main\(\)/,"int run()");
      return `namespace lesson${index} {\n${code}\n}`;
    });
    const calls=lessons.map((_,index)=>`std::cout << "CASE ${index}\\n"; if (lesson${index}::run()!=0) return 1;`).join("\n");
    fs.writeFileSync(source,[...includes].join("\n")+"\n"+definitions.join("\n")+"\nint main(){\n"+calls+"\nreturn 0;\n}\n");
    checked(cpp,["-std=c++17","-Wall","-Wextra","-Werror","-pedantic",source,"-o",executable],60000,env);
    const expected=lessons.map((lesson,index)=>`CASE ${index}\n`+lesson.expectedOutput).join("");
    assert.equal(checked(executable,[],5000,env),expected);
  } finally { clean(directory); }
});
test("seven Java worked programs compile for Java 17 and match their output",{skip:!available(javac,"-version") || !available(java,"-version")},()=>{
  const lessons=require("./java-programming");
  const testRoot=path.resolve(__dirname,"../.local");
  fs.mkdirSync(testRoot,{recursive:true});
  const directory=fs.mkdtempSync(path.join(testRoot,"coderz-java-"));
  try {
    const sources=lessons.map((lesson,index)=>{
      const source=path.join(directory,`Example${index}.java`);
      fs.writeFileSync(source,lesson.example.code.replace(/\bMain\b/g,`Example${index}`));
      return source;
    });
    checked(javac,["--release","17","-Xlint:all","-Werror","-d",directory,...sources]);
    for(const [index,lesson] of lessons.entries()) {
      assert.equal(checked(java,["-cp",directory,`Example${index}`],10000),lesson.expectedOutput,lesson.title);
    }
  } finally { clean(directory); }
});
