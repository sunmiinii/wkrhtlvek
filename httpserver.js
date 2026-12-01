const dotenv = require('dotenv').config();

var mysql = require('mysql2');
var conn = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

conn.connect();

conn.query('SELECT * FROM trips', function (err, rows, fields) {
    if (err) throw err;
    console.log(rows);
});

const express = require('express');
const app = express();

//body-parser 미들웨어 등록
const bodyParser = require('body-parser');
app.use(bodyParser.urlencoded({ extended: true }));
app.set('view engine', 'ejs');

app.use(express.static('public'));
app.use('/uploads', express.static('uploads'));

//multipart/form-data 미들웨어 등록
const multer = require('multer');
const path = require('path');

let storage = multer.diskStorage({
    destination: function (req, file, done) {
        done(null, 'uploads/');
    },
    filename: function (req, file, done) {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        done(null, unique + path.extname(file.originalname));
    }
})
let upload = multer({ storage: storage });

app.listen(process.env.PORT, function() {
    console.log('Server running at http://127.0.0.1:' + process.env.PORT + '/');
});

app.get('/', function(req, res) {
    res.send('메인 페이지');
});

// ----- 여행(trips) 라우트 -----

app.get('/trips', function (req, res) {
    const location = req.query.location;
    const q = req.query.q;
    let sql = `
        SELECT id, title, location,
               DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
               DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
               budget, created
        FROM trips
        WHERE 1=1
    `;
    const params = [];

    if (location) {
        sql += ' AND location = ?';
        params.push(location);
    }
    if (q) {
        sql += ' AND (title LIKE ? OR content LIKE ?)';
        params.push('%' + q + '%', '%' + q + '%');
    }

    sql += ' ORDER BY created DESC';

    conn.query(sql, params, function (err, rows) {
        if (err) {
            console.error(err);
            return res.status(500).send('목록 조회 실패');
        }
        res.render('trip-list.ejs', {
            data: rows,
            location: location || '',
            q: q || ''
        });
    });
});

app.get('/trips/new', function (req, res) {
    res.render('trip-enter.ejs');
});

app.post('/trips', upload.single('picture'), function (req, res) {
    const sql = `
        INSERT INTO trips (title, location, start_date, end_date, budget, content, cover_image, created)
        VALUES (?, ?, ?, ?, ?, ?, ?, NOW())
    `;
    const params = [
        req.body.title,
        req.body.location,
        req.body.start_date || null,
        req.body.end_date || null,
        Number(req.body.budget) || 0,
        req.body.content,
        req.file ? req.file.filename : null
    ];
    conn.query(sql, params, function (err) {
        if (err) {
            console.error(err);
            return res.status(500).send('저장 실패');
        }
        res.redirect('/trips');
    });
});

app.get('/trips/:id', function (req, res) {
    const sql = `
        SELECT id, title, location,
               DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
               DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
               budget, content, cover_image,
               DATE_FORMAT(created, '%Y-%m-%d') AS created
        FROM trips
        WHERE id = ?
    `;
    conn.query(sql, [req.params.id], function (err, rows) {
        if (err) {
            console.error(err);
            return res.status(500).send('조회 실패');
        }
        if (!rows[0]) {
            return res.status(404).send('글을 찾을 수 없습니다');
        }
        res.render('trip-contents.ejs', { data: rows[0] });
    });
});

app.get('/trips/:id/edit', function (req, res) {
    const sql = `
        SELECT id, title, location,
               DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
               DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
               budget, content, cover_image,
               DATE_FORMAT(created, '%Y-%m-%d') AS created
        FROM trips
        WHERE id = ?
    `;
    conn.query(sql, [req.params.id], function (err, rows) {
        if (err) {
            console.error(err);
            return res.status(500).send('조회 실패');
        }
        if (!rows[0]) {
            return res.status(404).send('글을 찾을 수 없습니다');
        }
        res.render('trip-edit.ejs', { data: rows[0] });
    });
});

app.post('/trips/:id', upload.single('picture'), function (req, res) {
    let sql = `
        UPDATE trips
        SET title = ?, location = ?, start_date = ?, end_date = ?, budget = ?, content = ?
    `;
    const params = [
        req.body.title,
        req.body.location,
        req.body.start_date || null,
        req.body.end_date || null,
        Number(req.body.budget) || 0,
        req.body.content
    ];
    if (req.file) {
        sql += ', cover_image = ?';
        params.push(req.file.filename);
    }
    sql += ' WHERE id = ?';
    params.push(req.params.id);
    conn.query(sql, params, function (err) {
        if (err) {
            console.error(err);
            return res.status(500).send('수정 실패');
        }
        res.redirect('/trips/' + req.params.id);
    });
});

app.post('/trips/:id/delete', function (req, res) {
    const sql = 'DELETE FROM trips WHERE id = ?';
    conn.query(sql, [req.params.id], function (err) {
        if (err) {
            console.error(err);
            return res.status(500).send('삭제 실패');
        }
        res.redirect('/trips');
    });
});