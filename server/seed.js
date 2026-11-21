require("dotenv").config();

const mongoose = require("mongoose");
const { Module } = require("./models");

const question = (topic, prompt, options, correctIndex, explanation, difficulty = "Medium") => ({
  topic,
  difficulty,
  prompt,
  options,
  correctIndex,
  explanation,
});

const modules = [
  {
    slug: "variables-and-data-types",
    title: "Variables & Data Types",
    duration: "12 min",
    summary: "Give your data a name and learn the core values Python understands.",
    objectives: ["Create and update variables", "Recognize strings, numbers, and booleans", "Convert between basic types"],
    notes: [
      "A variable is a name that points to a value. Python creates it when you assign with =.",
      "Strings hold text, integers hold whole numbers, floats hold decimals, and booleans are True or False.",
      "Use type(value) to inspect a value. int(), float(), and str() convert compatible values.",
    ],
    example: {
      title: "A few values, a few types",
      code: 'student = "Maya"\nlessons_done = 3\nprogress = 0.6\nis_ready = True\n\nprint(type(student).__name__)\nprint(lessons_done + 1)',
      explanation: "The type of student is str, and adding 1 to lessons_done produces 4.",
    },
    questions: [
      question("Variable assignment", 'What is the value of score after this code?\nscore = 7\nscore = score + 2', ["7", "9", '"score + 2"', "An error"], 1, "The second assignment reads 7, adds 2, then stores 9."),
      question("Data types", "Which value has the float type?", ['"3.5"', "3", "3.5", "True"], 2, "A number with a decimal point is a float."),
      question("Strings", "Which expression creates the string hello?", ["hello", '"hello"', "str", "string(hello)"], 1, "Text is written inside matching quotes in Python."),
      question("Booleans", "What is the value of is_open?\nis_open = 4 > 9", ["0", '"False"', "False", "None"], 2, "The comparison 4 > 9 evaluates to the boolean False."),
      question("Type conversion", "What does int('12') return?", ['"12"', "12", "12.0", "An error"], 1, "int converts a numeric string to the integer 12."),
      question("Variable naming", "Which is a valid Python variable name?", ["2nd_place", "class", "user-name", "user_name"], 3, "Names can contain underscores, but cannot start with a digit or use a keyword."),
      question("Type inspection", "What does type(2.0).__name__ return?", ['"int"', '"float"', '"number"', '"decimal"'], 1, "The literal 2.0 has Python type float."),
      question("Booleans", "Which value is a boolean?", ['"True"', "TRUE", "True", "1.0"], 2, "Python's boolean literals are capitalized True and False."),
      question("Type conversion", "What does str(25) produce?", ["25 as an integer", '"25" as text', "2.5", "An error"], 1, "str converts the integer into the text string '25'."),
      question("Variable assignment", "Which statement updates count by one?", ["count + 1", "count == count + 1", "count = count + 1", "count := 1"], 2, "Assignment stores the updated value back in count."),
    ],
  },
  {
    slug: "operators",
    title: "Operators",
    duration: "14 min",
    summary: "Use arithmetic, comparison, and logical operators to work with values.",
    objectives: ["Calculate with arithmetic operators", "Compare values", "Combine conditions with and, or, and not"],
    notes: [
      "Arithmetic operators include +, -, *, /, // (floor division), % (remainder), and ** (power).",
      "Comparisons such as ==, !=, <, and >= produce a boolean result.",
      "and is true only when both conditions are true; or is true when at least one is true.",
    ],
    example: {
      title: "Combine comparisons",
      code: "temperature = 22\nis_sunny = True\n\ncomfortable = temperature >= 20 and is_sunny\nprint(comfortable)",
      explanation: "Both conditions are true, so comfortable is True.",
    },
    questions: [
      question("Arithmetic", "What is 17 // 5?", ["3", "3.4", "2", "4"], 0, "Floor division returns the whole-number quotient."),
      question("Remainders", "What is the result of 14 % 4?", ["2", "3", "3.5", "4"], 0, "Four fits into fourteen three times, with a remainder of two."),
      question("Exponentiation", "What is 3 ** 2?", ["6", "9", "8", "5"], 1, "The ** operator raises the left value to the power of the right value."),
      question("Comparisons", "What does 5 != 5 evaluate to?", ["True", "False", "5", "An error"], 1, "!= means not equal; these two values are equal."),
      question("Logical operators", "What is True and False?", ["True", "False", "None", "An error"], 1, "and is true only when both sides are true."),
      question("Logical operators", "What is False or True?", ["True", "False", "None", "An error"], 0, "or is true when at least one side is true."),
      question("Operator precedence", "What is the value of 2 + 3 * 4?", ["20", "14", "24", "9"], 1, "Multiplication happens before addition, so 2 + 12 is 14."),
      question("Operator precedence", "What is the value of (2 + 3) * 4?", ["14", "20", "24", "9"], 1, "Parentheses are evaluated first, giving 5 * 4."),
      question("Comparisons", "What does 8 >= 8 evaluate to?", ["True", "False", "8", "An error"], 0, "Greater-than-or-equal includes equality."),
      question("Arithmetic", "What is the result of 9 / 2 in Python 3?", ["4", "4.5", "5", "4.0"], 1, "The / operator performs true division and returns 4.5."),
    ],
  },
  {
    slug: "conditionals",
    title: "Conditionals",
    duration: "15 min",
    summary: "Make your programs choose what to do with if, elif, and else.",
    objectives: ["Write if/else branches", "Order multiple conditions with elif", "Indent code blocks consistently"],
    notes: [
      "An if statement runs its indented block when its condition is true.",
      "Use elif for another condition and else for the fallback. Only the first matching branch runs.",
      "A colon starts each branch block. Indentation defines which statements belong to it.",
    ],
    example: {
      title: "Choose a message",
      code: "score = 84\n\nif score >= 80:\n    print('Passed')\nelse:\n    print('Try again')",
      explanation: "Because 84 is at least 80, the program prints Passed.",
    },
    questions: [
      question("if statements", "When does the body of an if statement run?", ["Whenever the program starts", "When its condition is true", "Only after else", "When its condition is false"], 1, "The if block executes only when the condition evaluates to True."),
      question("Branch order", "A score is 92. Which branch runs first?\nif score >= 80: ...\nelif score >= 60: ...", ["The if branch", "The elif branch", "Both branches", "Neither branch"], 0, "The first condition is true, so later branches are skipped."),
      question("else", "How many conditions can an else clause have?", ["One", "Two", "Any number", "None; else has no condition"], 3, "else is the fallback branch and has no condition expression."),
      question("Syntax", "What punctuation comes at the end of an if condition?", ["Semicolon ;", "Colon :", "Comma ,", "Period ."], 1, "A colon introduces the indented body of the branch."),
      question("Indentation", "What indicates the statements inside an if block?", ["Curly braces", "Parentheses", "Indentation", "Quotation marks"], 2, "Python uses indentation to group statements into blocks."),
      question("Comparisons", "Which condition checks that age is at least 18?", ["age > 18", "age >= 18", "age = 18", "age <= 18"], 1, ">= includes values equal to 18 as well as greater values."),
      question("elif", "What does elif mean in a conditional chain?", ["Run every condition", "Check another condition if earlier ones were false", "End the program", "Repeat the if block"], 1, "elif checks its condition only when preceding branches did not match."),
      question("Branch order", "What prints when x is 4?\nif x > 2: print('A')\nif x > 3: print('B')", ["A only", "B only", "A then B", "Nothing"], 2, "These are two independent if statements, and both conditions are true."),
      question("Truth values", "Which value makes if ready: run its body?", ["0", "False", "None", "True"], 3, "The boolean True satisfies the condition."),
      question("Syntax errors", "What is missing here?\nif ready\n    print('Go')", ["A closing quote", "A colon after ready", "A semicolon", "Parentheses around ready"], 1, "Python requires a colon after the if condition."),
    ],
  },
  {
    slug: "loops",
    title: "Loops",
    duration: "16 min",
    summary: "Repeat useful work with for loops, while loops, and range().",
    objectives: ["Loop over sequences", "Use range() to count", "Control loops with break and continue"],
    notes: [
      "A for loop visits each item in an iterable, such as a list or range.",
      "range(stop) starts at 0 and stops before stop. range(start, stop) also stops before stop.",
      "A while loop repeats as long as its condition is true. Update the condition to avoid infinite loops.",
    ],
    example: {
      title: "Count with range",
      code: "total = 0\nfor number in range(1, 4):\n    total += number\n\nprint(total)",
      explanation: "range(1, 4) gives 1, 2, and 3, so total is 6.",
    },
    questions: [
      question("range()", "How many times does for i in range(4): run?", ["3", "4", "5", "Forever"], 1, "range(4) produces 0, 1, 2, and 3."),
      question("for loops", "What values are produced by range(2, 5)?", ["2, 3, 4", "2, 3, 4, 5", "0, 1, 2, 3, 4", "3, 4, 5"], 0, "range includes the start and stops before the end value."),
      question("while loops", "When does a while loop stop?", ["When its condition becomes false", "After exactly one iteration", "When it reaches an else statement", "It never stops"], 0, "The loop checks its condition before each iteration."),
      question("Loop variables", "What does this print?\nfor letter in 'cat':\n    print(letter)", ["cat on one line", "c, a, then t on separate lines", "Only c", "An error"], 1, "A for loop iterates through each character in the string."),
      question("break", "What does break do inside a loop?", ["Skips to the next iteration", "Exits the nearest loop", "Restarts the loop", "Pauses the program"], 1, "break immediately exits the nearest enclosing loop."),
      question("continue", "What does continue do inside a loop?", ["Exits the loop", "Skips to the next iteration", "Repeats the previous iteration", "Stops Python"], 1, "continue skips the remaining statements in this iteration."),
      question("Loop output", "How many times does this print?\nfor _ in range(1, 6, 2):\n    print('Hi')", ["2", "3", "4", "5"], 1, "The values are 1, 3, and 5, so the body runs three times."),
      question("Infinite loops", "What must a while loop usually do to finish?", ["Change something that affects its condition", "Use a for loop too", "Print its condition", "Contain a break in every case"], 0, "If the condition never changes from true, the loop may run forever."),
      question("Nested loops", "If an outer loop runs 3 times and an inner loop runs 2 times each time, how many inner iterations occur?", ["2", "3", "5", "6"], 3, "The inner body runs 3 × 2 = 6 times."),
      question("range()", "What is list(range(3))?", ["[1, 2, 3]", "[0, 1, 2]", "[0, 1, 2, 3]", "[3]"], 1, "A one-argument range starts at zero and excludes its stop value."),
    ],
  },
  {
    slug: "functions",
    title: "Functions",
    duration: "18 min",
    summary: "Package reusable logic into functions with parameters and return values.",
    objectives: ["Define and call functions", "Pass arguments into parameters", "Return a value from a function"],
    notes: [
      "Define a function with def, a name, parentheses, and a colon. Its body is indented.",
      "Parameters are names in the definition; arguments are the values passed in a call.",
      "return sends a value back to the caller. A function without return produces None.",
    ],
    example: {
      title: "A reusable greeting",
      code: "def greet(name):\n    return 'Hello, ' + name\n\nmessage = greet('Ari')\nprint(message)",
      explanation: "The argument 'Ari' is assigned to name and the function returns a greeting.",
    },
    questions: [
      question("Defining functions", "Which keyword begins a Python function definition?", ["function", "def", "fun", "return"], 1, "Python uses def to define a function."),
      question("Calling functions", "How do you call a function named start?", ["start", "call start", "start()", "def start"], 2, "Parentheses call the function, even when it takes no arguments."),
      question("Parameters", "In def double(number):, what is number?", ["An argument", "A parameter", "The return value", "A keyword"], 1, "number is the parameter named in the function definition."),
      question("Arguments", "In double(6), what is 6?", ["A parameter", "An argument", "A function name", "A return statement"], 1, "6 is the argument passed to the function call."),
      question("return", "What does return 10 do?", ["Prints 10 automatically", "Sends 10 back to the caller", "Repeats the function", "Creates a variable named 10"], 1, "return provides a result that the calling code can use."),
      question("Return values", "What does a function return if it reaches the end without a return statement?", ["0", "False", "None", "An empty string"], 2, "Python functions return None by default when no return value is specified."),
      question("Function scope", "A variable created inside a function is usually available where?", ["Everywhere in the program", "Only inside that function", "Only in the next function", "Nowhere"], 1, "A local variable is scoped to the function where it is created."),
      question("Default parameters", "What does this call return?\ndef add(a, b=2): return a + b\nadd(3)", ["3", "5", "2", "An error"], 1, "The default value 2 is used for b, so the result is 5."),
      question("Function output", "What prints?\ndef shout():\n    print('Hey')\nresult = shout()\nprint(result)", ["Hey only", "None only", "Hey then None", "An error"], 2, "The function prints Hey and implicitly returns None."),
      question("Reusable code", "What is a key benefit of putting repeated logic in a function?", ["It runs without being called", "It makes the logic reusable", "It removes all variables", "It guarantees no errors"], 1, "A function lets you call the same named behavior from multiple places."),
    ],
  },
].map((module, index) => ({ ...module, order: index + 1, subjectId: "python" }));

const extraQuestions = {
  "variables-and-data-types": [
    question("Strings", 'What does "Py" + "thon" produce?', ['"Python"', '"Py thon"', "An error", "2"], 0, "The + operator joins the two strings."),
    question("Data types", "What is the type of 3.0?", ["int", "float", "str", "bool"], 1, "A numeric literal with a decimal point is a float."),
    question("Type conversion", "What does int(-2.7) return?", ["-3", "-2", "2", "An error"], 1, "int truncates the decimal part toward zero."),
    question("Type inspection", "What does type(False).__name__ return?", ['"bool"', '"int"', '"str"', '"false"'], 0, "False is a boolean value, whose type name is bool."),
    question("Variable assignment", "After a = 5; b = a; a = 8, what is b?", ["5", "8", "13", "An error"], 0, "b was assigned the value 5; changing a later does not change b."),
    question("Data types", "What type of value does 10 / 2 produce in Python 3?", ["int", "float", "str", "bool"], 1, "The / operator returns a float, even when the division is exact."),
    question("Booleans", "What does bool('') return?", ["True", "False", "None", "An error"], 1, "An empty string is falsy."),
    question("Type conversion", "What does float('2.5') return?", ["2", "2.5 as a float", '"2.5"', "An error"], 1, "float converts a valid decimal string to a float."),
    question("Variable naming", "Are total and Total the same variable name in Python?", ["Yes, names ignore case", "No, names are case-sensitive", "Only in functions", "Only in Python 2"], 1, "Python distinguishes uppercase and lowercase letters in identifiers."),
    question("Strings", "What does len('code') return?", ['"4"', "4", "3", "An error"], 1, "The string contains four characters."),
    question("Data types", "Which value is an integer?", ["-4", '"-4"', "-4.0", "False"], 0, "An integer is a whole number without a decimal point."),
    question("Type inspection", "What does type('7').__name__ return?", ['"int"', '"float"', '"str"', '"number"'], 2, "Quotes make 7 a string rather than a number."),
    question("Type conversion", "What happens when Python evaluates '5' + 1?", ["It returns '51'", "It returns 6", "It raises a TypeError", "It returns 5"], 2, "Python does not implicitly combine a string and an integer with +."),
    question("Strings", "What does name[0] return when name = 'Ava'?", ['"A"', '"v"', '"a"', "0"], 0, "String indexing starts at zero, so index 0 is the first character."),
    question("Variable assignment", "Which symbol assigns a value to a variable?", ["==", "=", "!=", "->"], 1, "A single equals sign assigns; == compares for equality."),
  ],
  operators: [
    question("Operator precedence", "What is 5 * 2 + 1?", ["15", "11", "21", "13"], 1, "Multiplication happens first: 10 + 1 is 11."),
    question("Remainders", "What is 18 % 5?", ["3", "3.6", "2", "5"], 0, "Five goes into eighteen three times with a remainder of three."),
    question("Logical operators", "What is not True?", ["True", "False", "None", "An error"], 1, "not reverses a boolean value."),
    question("Operator precedence", "What is True or False and False?", ["True", "False", "None", "An error"], 0, "and is evaluated before or, so this is True or False."),
    question("Logical operators", "What is 1 < 3 and 3 < 5?", ["True", "False", "3", "An error"], 0, "Both comparisons are true, so and returns True."),
    question("Comparisons", 'What is the result of 4 == "4"?', ["True", "False", "4", "An error"], 1, "The integer 4 and string '4' have different values and types."),
    question("Exponentiation", "What is 2 ** 3?", ["6", "8", "9", "5"], 1, "2 raised to the third power is 8."),
    question("Arithmetic", "What is 10 / 4 in Python 3?", ["2", "2.5", "3", "2.0"], 1, "True division returns 2.5."),
    question("Operator precedence", "What is 9 - 2 * 3?", ["21", "3", "15", "7"], 1, "Multiplication first gives 9 - 6, which is 3."),
    question("Logical operators", "What is not (4 > 2)?", ["True", "False", "4", "An error"], 1, "4 > 2 is True, and not True is False."),
    question("Comparisons", "What does 3 <= 2 evaluate to?", ["True", "False", "2", "An error"], 1, "Three is not less than or equal to two."),
    question("Comparisons", "What does 5 != 3 evaluate to?", ["True", "False", "2", "An error"], 0, "The values are different, so not-equal evaluates to True."),
    question("Operator precedence", "What is 3 * (2 + 4)?", ["18", "14", "20", "10"], 0, "Parentheses are evaluated first: 3 * 6 is 18."),
    question("Arithmetic", "What is 20 // 6?", ["3", "3.33", "2", "4"], 0, "Floor division returns the whole-number quotient."),
    question("Logical operators", "What is False and (1 / 0 > 2)?", ["True", "False", "An error", "None"], 1, "and short-circuits: the right side is not evaluated when the left side is false."),
  ],
  conditionals: [
    question("if statements", "Does score = 80 satisfy score >= 80?", ["Yes", "No", "Only in an else block", "It raises an error"], 0, "The >= comparison includes equality."),
    question("else", "When does an else block run?", ["When every preceding condition is false", "Whenever the first if is true", "Before the if block", "Only inside a loop"], 0, "else is the fallback when no earlier branch matched."),
    question("Branch order", "Can more than one branch in a single if/elif/else chain run?", ["Yes, always", "Yes, if all are true", "No, only the first matching branch runs", "Only the else and if"], 2, "Python stops checking the chain after the first matching branch."),
    question("Truth values", "Will if []: run its body?", ["Yes, an empty list is truthy", "No, an empty list is falsy", "Only in a loop", "It is a syntax error"], 1, "Empty collections are falsy in Python."),
    question("Syntax", "Which operator checks whether x equals 5 in a condition?", ["=", "==", ":=", "!="], 1, "Use == for equality comparison; = is assignment."),
    question("Logical operators", "When is if age >= 13 and age < 20 true?", ["For ages 13 through 19", "Only for age 13", "For all ages above 20", "For ages below 13"], 0, "Both comparisons must be true, defining the range from 13 up to but not including 20."),
    question("Branch order", "If x is 8, which branch runs?\nif x > 5: ...\nelif x > 2: ...\nelse: ...", ["if", "elif", "else", "Both if and elif"], 0, "The first condition is true, so the rest of the chain is skipped."),
    question("Indentation", "What happens if a block's indentation is inconsistent?", ["Python ignores the extra spaces", "Python may raise an IndentationError", "The block becomes a comment", "The code runs twice"], 1, "Python requires consistent indentation to determine block structure."),
    question("Comparisons", "Which condition checks that temperature is below zero?", ["temperature > 0", "temperature <= 0", "temperature < 0", "temperature == 0"], 2, "The < operator tests strictly below zero."),
    question("Nested conditionals", "Can an if statement appear inside another if block?", ["Yes, this is a nested conditional", "No, never", "Only without indentation", "Only inside else"], 0, "A nested if is allowed when it is indented inside the outer block."),
    question("Truth values", "Will if 0: run its body?", ["Yes", "No, zero is falsy", "Only if converted to a string", "It raises a TypeError"], 1, "The numeric value zero is falsy."),
    question("elif", "What must follow elif?", ["A condition and a colon", "A return statement", "An assignment only", "A semicolon"], 0, "elif introduces another condition and its indented body."),
    question("Comparisons", "What does 7 < 7 evaluate to?", ["True", "False", "7", "An error"], 1, "The < operator is strict; 7 is not less than itself."),
    question("Branch order", "What is printed when x = 1?\nif x < 0: print('A')\nelse: print('B')", ["A", "B", "A then B", "Nothing"], 1, "The condition is false, so the else block prints B."),
    question("Syntax", "What is required after the condition in if ready:", ["A comma", "A colon", "A semicolon", "A closing brace"], 1, "A colon marks the start of the indented conditional block."),
  ],
  loops: [
    question("range()", "Which values are generated by range(1, 5, 2)?", ["1, 3", "1, 3, 5", "2, 4", "1, 2, 3, 4"], 0, "The step is two and the stop value 5 is excluded."),
    question("range()", "Which values are generated by range(5, 0, -2)?", ["5, 3, 1", "5, 3, 1, 0", "0, 2, 4", "5, 4, 3, 2, 1"], 0, "A negative step counts down and stops before zero."),
    question("while loops", "If i starts at 0, how many times does while i < 3 run when i increases by 1 each time?", ["2", "3", "4", "Forever"], 1, "The body runs for i equal to 0, 1, and 2."),
    question("Loop output", "What does for i in range(2): print(i) print?", ["1 then 2", "0 then 1", "0 then 1 then 2", "Only 2"], 1, "range(2) generates 0 and 1."),
    question("range()", "How many times does range(3, 3) iterate?", ["0", "1", "3", "Forever"], 0, "The start equals the excluded stop, so the range is empty."),
    question("Loops", "What does for item in ['a', 'b'] visit?", ["Only 'a'", "'a' then 'b'", "The list as one item", "Nothing"], 1, "A for loop visits each item in the list in order."),
    question("break", "What happens after break runs inside a nested loop?", ["Both loops always end", "The nearest enclosing loop ends", "Only the current iteration pauses", "The outer loop restarts"], 1, "break exits the closest loop that contains it."),
    question("continue", "If continue runs in a loop, does the loop terminate?", ["Yes, immediately", "No, it moves to the next iteration", "It restarts the entire program", "Only if it is a while loop"], 1, "continue skips the rest of the current iteration."),
    question("Infinite loops", "What is a common cause of an accidental infinite while loop?", ["The condition never becomes false", "Using a variable", "Printing in the loop", "Using parentheses"], 0, "A loop can continue forever if nothing changes its true condition."),
    question("range()", "How many values are in range(2, 7)?", ["4", "5", "6", "7"], 1, "The generated values are 2, 3, 4, 5, and 6."),
    question("Loop output", "How many times does for x in range(4): run?", ["3", "4", "5", "0"], 1, "range(4) contains four values."),
    question("while loops", "How many times does while False: run?", ["0", "1", "Forever", "It is invalid syntax"], 0, "The condition is false before the first iteration."),
    question("Nested loops", "An outer loop runs twice and an inner loop runs three times per outer iteration. How many times does the inner body run?", ["3", "5", "6", "9"], 2, "The inner body runs 2 × 3, or 6 times."),
    question("range()", "What does list(range(4, 1, -1)) produce?", ["[4, 3, 2]", "[4, 3, 2, 1]", "[1, 2, 3]", "[4, 1]"], 0, "The range counts down by one and excludes the stop value 1."),
    question("Loop variables", "After for item in [2, 4]: pass, what is item?", ["2", "4", "The list [2, 4]", "It is undefined"], 1, "After normal completion, item retains the last value visited."),
  ],
  functions: [
    question("return", "What does this function call return?\ndef add(a, b): return a + b\nadd(2, 5)", ["7", "25", "None", "An error"], 0, "The function adds its arguments and returns 7."),
    question("Parameters", "What happens if a required function argument is missing?", ["The missing value becomes zero", "Python raises a TypeError", "The function is skipped", "The parameter becomes None"], 1, "A required parameter must receive an argument."),
    question("return", "What happens to statements after a return in the same function block?", ["They run first", "They do not run", "They run only in a loop", "They become global"], 1, "return exits the current function immediately."),
    question("Default parameters", "What does this return?\ndef greet(name='Sam'): return name\ngreet()", ['"Sam"', "None", '"name"', "An error"], 0, "The default argument is used because no value was supplied."),
    question("print and return", "Which statement sends a result back so the caller can store it?", ["print(value)", "return value", "def value", "input(value)"], 1, "return provides the function result to the calling code."),
    question("Calling functions", "How many times is f called here?\nf()\nf()", ["0", "1", "2", "3"], 2, "Each call expression executes the function once."),
    question("Function scope", "Can code outside a function normally use a local variable created only inside it?", ["Yes, always", "No, it is local to the function", "Only with print", "Only if it is an integer"], 1, "Local variables are available within their defining function."),
    question("Arguments", "How can you pass 4 as the value for parameter count?", ["run(count: 4)", "run(count=4)", "run(4=count)", "run->count(4)"], 1, "Keyword arguments use the parameter name followed by = and its value."),
    question("Default parameters", "Which call overrides b=2 in def add(a, b=2)?", ["add(3)", "add(3, 5)", "add()", "add(b)"], 1, "The second positional argument supplies a new value for b."),
    question("Function output", "What is printed?\ndef f(): return 4\nprint(f())", ["f", "4", "None", "Nothing"], 1, "print displays the value returned by f."),
    question("return", "What value does return with no expression provide?", ["0", "False", "None", "An empty string"], 2, "A bare return returns None."),
    question("Parameters", "In def area(width, height):, which are the parameters?", ["area only", "width and height", "width only", "The values in the call"], 1, "Parameters are the names listed in the function definition."),
    question("Reusable code", "Which call passes 'Lee' to a function named greet?", ["greet 'Lee'", "greet('Lee')", "def greet('Lee')", "call(greet, 'Lee')"], 1, "The argument is placed inside the function call's parentheses."),
    question("Function definitions", "What punctuation ends a def line?", ["A colon", "A comma", "A semicolon", "A period"], 0, "A colon introduces the indented function body."),
    question("Function scope", "When does a function's body execute?", ["As soon as Python reads def", "When the function is called", "Only when imported", "After the program exits"], 1, "Defining a function stores its behavior; calling it runs the body."),
  ],
};

const supplementaryNotes = {
  "variables-and-data-types": [
    "Names are case-sensitive. Use descriptive snake_case names; start with a letter or underscore and avoid Python keywords.",
    "A comparison produces a boolean: 4 > 9 is False. input() returns text; convert it with int() or float() when you need a number.",
    "Practice: store a student name and two numeric scores, calculate their average, and print the name and average."
  ],
  operators: [
    "Evaluate parentheses first, then powers, multiplication/division/remainder, and addition/subtraction. Use parentheses to make intent clear.",
    "not reverses a boolean. For boolean operands, and requires both conditions and or requires at least one. Division by zero raises ZeroDivisionError.",
    "Practice: calculate the quotient and remainder of 17 divided by 5, then check whether a score is between 80 and 100 inclusive."
  ],
  conditionals: [
    "Use == to compare and = to assign. An if/elif/else chain runs only its first matching branch; separate if statements are checked independently.",
    "False, None, zero, and empty strings or collections are false in a condition. Indent each block consistently, normally with four spaces.",
    "Practice: print Distinction for scores of at least 90, Pass for at least 80, and Retake otherwise. Test 79, 80, and 90."
  ],
  loops: [
    "break exits the nearest enclosing loop; continue skips the rest of the current iteration. A nested inner loop runs again for each outer iteration.",
    "range(start, stop, step) excludes stop and permits a negative step. Accumulators such as total += number collect values as the loop runs.",
    "Practice: add the even numbers from 1 through 10 using a loop. Your final total should be 30."
  ],
  functions: [
    "Variables assigned inside a function are normally local to it. return exits the function immediately; print displays output and does not replace returning a value.",
    "Default parameters supply omitted arguments: def add(a, b=2): can be called as add(3) or add(3, b=5). Keyword arguments name the parameter explicitly.",
    "Practice: define a function that accepts a score and returns whether it is at least 80. Call it with 79 and 80 and print the results."
  ]
};

const fullQuestionBank = modules.map((module) => ({
  ...module,
  notes: [...module.notes, ...supplementaryNotes[module.slug]],
  questions: [...module.questions, ...extraQuestions[module.slug]],
}));

fullQuestionBank.push(require("./debugging-modules").find(m=>m.subjectId==="python"));

fullQuestionBank.push(require("./syntax-modules").find(m=>m.subjectId==="python"));

require("./question-quality").applyQuestionCorrections(fullQuestionBank);

async function seed() {
  const uri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/coderz_assessment_portal";
  await mongoose.connect(uri);
  for (const module of fullQuestionBank) {
    await Module.findOneAndUpdate({ slug: module.slug }, module, { upsert: true, new: true, runValidators: true });
  }
  console.log(`Seeded ${fullQuestionBank.length} Python modules with ${fullQuestionBank.reduce((sum, item) => sum + item.questions.length, 0)} questions.`);
  await require("./seed-computer").seedComputerBasics();
  console.log("Computer ready: 5 modules and 125 questions.");
  await require("./seed-notepad").seedNotepad();
  console.log("Notepad ready: 5 modules and 125 questions.");
  await require("./seed-word").seedWord();
  console.log("MS Word ready: 5 modules and 125 questions.");
  await require("./seed-excel").seedExcel();
  console.log("MS Excel ready: 5 modules and 125 questions.");
  await require("./seed-c").seedC();
  console.log("C Programming ready: 7 modules and 175 questions.");
  await require("./seed-cpp").seedCpp();
  await require("./seed-java").seedJava();
  console.log("C++ Programming and Java Programming ready: 14 modules and 350 questions.");
  await require("./migrate-titles").migrateTitles();
  await require("./seed-mysql").seedMysql();
  console.log("MySQL ready: 5 modules and 125 questions.");
  await require("./seed-fullstack").seedFullstack();
  console.log("Full Stack Development ready; existing MySQL reused.");
  await require("./seed-data-analyst").seedDataAnalyst();
  console.log("Data Analyst ready; existing Python, Excel, and MySQL reused.");
  await require("./seed-data-science").seedDataScience();
  console.log("Data Science ready; five existing foundation courses reused.");
  await mongoose.disconnect();
}

module.exports = { fullQuestionBank, supplementaryNotes };

if (require.main === module) {
  seed().catch((error) => {
    console.error("Could not seed the database:", error.message);
    process.exitCode = 1;
  }).finally(() => mongoose.disconnect());
}
