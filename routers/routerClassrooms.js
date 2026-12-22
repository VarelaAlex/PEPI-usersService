const express = require("express");
const database = require("../database");
let { authenticateToken, isTeacher } = require("../auth");

const routerClassrooms = express.Router();

routerClassrooms.post("/", authenticateToken, isTeacher, async (req, res) => {

	let { name, level } = req.body;
	let teacherId = req.user?.id;

	if ( !name?.trim() ) {
		return res.status(400).json({ error: { name: "classrooms.create.error.name" } });
	}

	if ( !teacherId ) {
		return res.status(400).json({ error: { teacher: "classrooms.create.error.teacher" } });
	}

	let classroom = null;
	try {
		let classroomName = await database.query(
			"SELECT name FROM classrooms WHERE name = ? AND teacherId = ?",
			[name, teacherId]
		);

		if ( classroomName.length > 0 ) {
			return res.status(404).json({ error: { name: "classrooms.create.error.repeated" } });
		}

		classroom =
			await database.query(
				"INSERT INTO classrooms (name,level, teacherId) VALUES (?,?,?)",
				[name, level, teacherId]
			);
	}
	catch ( e ) {
		return res.status(500).json({ error: { type: "internalServerError", message: e } });
	}
	finally {

	}

	res.status(200).json({ inserted: classroom });
});

routerClassrooms.get("/list", authenticateToken, isTeacher, async (req, res) => {

	let teacherId = req.user?.id;

	if ( !teacherId ) {
		return res.status(400).json({ error: { teacherId: "classrooms.list.error.teacher" } });
	}

	let classrooms = null;
	try {
		classrooms =
			await database.query(
				"SELECT c.id, c.name, COUNT(s.id) numberStudents FROM classrooms c LEFT JOIN students s ON s.classroomId=c.id WHERE teacherId=? GROUP BY c.name",
				[teacherId]
			);
	}
	catch ( e ) {
		return res.status(500).json({ error: { type: "internalServerError", message: e } });
	}
	finally {

	}

	if ( classrooms?.length <= 0 ) {
		return res.status(404).json({ error: { email: "classrooms.list.error.notExist" } });
	}

	res.status(200).json(classrooms);
});

routerClassrooms.put("/:classroomName", authenticateToken, isTeacher, async (req, res) => {

	let { classroomName } = req.params;
	let { name, level } = req.body;
	let teacherId = req.user?.id;

	if ( !classroomName?.trim() ) {
		return res.status(400).json({ error: { classroomName: "classrooms.create.error.classroomName" } });
	}

	if ( !name?.trim() ) {
		return res.status(400).json({ error: { newClassroomName: "classrooms.create.error.newClassroomName" } });
	}

	if ( !teacherId ) {
		return res.status(400).json({ error: { teacher: "classrooms.create.error.teacher" } });
	}

	let classroom = null;
	try {
		let classroomNameFound = await database.query(
			"SELECT name FROM classrooms WHERE name = ? AND teacherId = ?",
			[name, teacherId]
		);

		if ( classroomNameFound.length && classroomName !== name ) {
			return res.status(404).json({ error: { repeatedName: "classrooms.create.error.repeated" } });
		}

		classroom =
			await database.query(
				"UPDATE classrooms SET name = ?, level = ? WHERE name = ? AND teacherId = ?",
				[name, level, classroomName, teacherId]
			);
	}
	catch ( e ) {
		return res.status(500).json({ error: { type: "internalServerError", message: e } });
	}
	finally {

	}

	res.status(200).json({ updated: classroom });
});

routerClassrooms.get("/:classroomName", authenticateToken, isTeacher, async (req, res) => {

	let { classroomName } = req.params;

	if ( !classroomName ) {
		return res.status(400).json({ error: { classroomName: "classrooms.detail.error.classroomName" } });
	}

	let classroom = null;
	try {
		classroom = await database.query("SELECT c.name, c.level FROM classrooms c WHERE name = ?", [classroomName]);
	}
	catch ( e ) {
		return res.status(500).json({ error: { type: "internalServerError", message: e } });
	}
	finally {

	}

	if ( !classroom ) {
		return res.status(404).json({ error: { email: "classrooms.detail.error.notExist" } });
	}

	res.status(200).json(classroom);
});

routerClassrooms.delete("/:classroomName", authenticateToken, isTeacher, async (req, res) => {

	let { classroomName } = req.params;
	let teacherId = req.user?.id;

	if ( !teacherId ) {
		return res.status(400).json({ error: { teacherId: "classrooms.delete.error.teacher" } });
	}

	if ( !classroomName?.trim() ) {
		return res.status(400).json({ error: { id: "classrooms.delete.error.name" } });
	}

	let result = null;

	try {
		result =
			await database.query("DELETE FROM classrooms WHERE name = ? AND teacherId = ?", [classroomName, teacherId]);
	}
	catch ( e ) {
		return res.status(500).json({ error: { type: "internalServerError", message: e } });
	}
	finally {

	}

	if ( result?.affectedRows === 0 ) {
		return res.status(404).json({ error: { classroom: "classrooms.delete.error.notExist" } });
	}

	res.status(200).json({ deleted: true });
});

routerClassrooms.get("/report/:classroomName", authenticateToken, isTeacher, async (req, res) => {
	let {classroomName} = req.params;

	if (!classroomName?.trim()) {
		return res.status(400).json({error: {id: "classrooms.report.error.name"}});
	}

	let result = null;

	try {
		result = await database.query(`
			SELECT
				cla.name AS classroomName,
				stu.id AS studentId,
				stu.username,
				stu.age,
				stu.socioEconomicLevel,
				stu.nationalOrigin,
				stu.learningReadingRisk,
				stu.learningWritingRisk,
				stu.specificSupportNeeds,
				stu.otherSpecificSupportNeeds,
				stu.familyBackground,
				stu.learningDiagnosedDifficulties,
				stu.educationalSupport,
				stu.otherEducationalSupport,
				stu.firstWords,
				sur.id AS surveyId,
				sur.score,
				sur.date AS surveyDate,
				sur.surveyCode,
				sur.*
			FROM classrooms cla
			JOIN students stu ON stu.classroomId = cla.id
			LEFT JOIN surveys sur
				ON sur.studentId = stu.id
				AND sur.surveyCode = CASE WHEN stu.age > 5 THEN 'B' ELSE 'A' END
				AND sur.id = (
					SELECT surLatest.id
					FROM surveys surLatest
					WHERE surLatest.studentId = stu.id
						AND surLatest.surveyCode = CASE WHEN stu.age > 5 THEN 'B' ELSE 'A' END
					ORDER BY surLatest.date DESC, surLatest.id DESC
					LIMIT 1
				)
			WHERE cla.name = ?
			ORDER BY stu.id
		`, [classroomName]);
	} catch (e) {
		return res.status(500).json({error: {type: "internalServerError", message: e}});
	}

	if (!Array.isArray(result)) {
		return res.status(404).json({error: {classroom: "classrooms.report.error.notExist"}});
	}

	res.status(200).json({result});
})

module.exports = routerClassrooms;