-- MySQL learning exercises: use a disposable practice session.
-- Temporary tables are session-local; no production data is used.
-- These exercises do not run automatically in the assessment portal.

-- Databases, Tables & Keys
CREATE TEMPORARY TABLE mysql_students (
  student_id INT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  score INT
);
INSERT INTO mysql_students (student_id,name,score)
VALUES (1,'Asha',84),(2,'Bala',91),(3,'Cara',70);
SELECT name,score FROM mysql_students ORDER BY student_id;

-- Insert, Update & Delete
CREATE TEMPORARY TABLE mysql_items (
  item_id INT PRIMARY KEY,
  item_name VARCHAR(50) NOT NULL,
  quantity INT NOT NULL
);
INSERT INTO mysql_items (item_id,item_name,quantity)
VALUES (1,'Notebook',2),(2,'Pen',3),(3,'Folder',1);
UPDATE mysql_items SET quantity=4 WHERE item_id=2;
DELETE FROM mysql_items WHERE item_id=3;
SELECT item_name,quantity FROM mysql_items ORDER BY item_id;

-- Select, Filter & Sort
CREATE TEMPORARY TABLE mysql_results (
  student_id INT PRIMARY KEY, name VARCHAR(50), score INT
);
INSERT INTO mysql_results VALUES (1,'Asha',84),(2,'Bala',91),(3,'Cara',70);
SELECT name,score FROM mysql_results
WHERE score>=80
ORDER BY score DESC,student_id ASC;

-- Aggregates & Grouped Summaries
CREATE TEMPORARY TABLE mysql_scores (
  student_id INT PRIMARY KEY, name VARCHAR(50),
  course VARCHAR(30), score INT
);
INSERT INTO mysql_scores VALUES
(1,'Asha','Python',84),(2,'Bala','Python',91),(3,'Cara','Java',70);
SELECT course,COUNT(*) AS student_count,AVG(score) AS average_score
FROM mysql_scores GROUP BY course
HAVING COUNT(*)>=2 ORDER BY course;

-- Joins, Relationships & NULL
CREATE TEMPORARY TABLE mysql_courses (course_id INT PRIMARY KEY,course_name VARCHAR(30));
CREATE TEMPORARY TABLE mysql_enrollments (student_id INT PRIMARY KEY,name VARCHAR(50),course_id INT);
INSERT INTO mysql_courses VALUES (1,'Python'),(2,'Java');
INSERT INTO mysql_enrollments VALUES (1,'Asha',1),(2,'Bala',1),(3,'Cara',NULL);
SELECT s.name,c.course_name FROM mysql_enrollments AS s
LEFT JOIN mysql_courses AS c ON s.course_id=c.course_id
ORDER BY s.student_id;

