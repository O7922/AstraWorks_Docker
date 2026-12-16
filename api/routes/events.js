const express = require('express');
const router = express.Router();

// ★ DB接続は既存ルート(places.js など)と同じ取り方に合わせてください。
//   ここでは「mysql2/promise の pool を export している ../db.js」を想定しています。
const pool = require('../db');

const DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// "YYYY-MM-DDTHH:mm" -> "YYYY-MM-DD HH:mm:00" (実在する日時かも検証)
function toSqlDatetime(s) {
    if (typeof s !== 'string' || !DATETIME_RE.test(s)) return null;
    const d = new Date(s + ':00Z');               // 検証用にUTC扱いでパース(保存には使わない)
    if (isNaN(d.getTime()) || d.toISOString().slice(0, 16) !== s) return null;
    return s.replace('T', ' ') + ':00';
}

// ------------------------------------------------------------
// GET /routes/events
// 終了から24時間以内のものまで(終了済みでも24時間までは残す)、開始が早い順
// ------------------------------------------------------------
router.get('/', async (req, res) => {
    try {
        const [rows] = await pool.query(`
            SELECT e.id,
                   e.title,
                   DATE_FORMAT(e.start_at, '%Y-%m-%dT%H:%i') AS startAt,
                   DATE_FORMAT(e.end_at,   '%Y-%m-%dT%H:%i') AS endAt,
                   e.place_id AS placeId,
                   p.name     AS placeName,
                   e.image
              FROM events e
              LEFT JOIN places p ON p.id = e.place_id
             WHERE e.end_at >= (NOW() - INTERVAL 24 HOUR)
             ORDER BY e.start_at ASC, e.id ASC
        `);
        res.json(rows);
    } catch (err) {
        console.error('GET /events error:', err);
        res.status(500).json({ error: 'イベント一覧の取得に失敗しました' });
    }
});

// ------------------------------------------------------------
// POST /routes/events
// body: { title, startAt, endAt, placeId, image? }
// ------------------------------------------------------------
router.post('/', async (req, res) => {
    try {
        const { title, startAt, endAt, placeId, image } = req.body || {};

        const t = typeof title === 'string' ? title.trim() : '';
        if (!t) return res.status(400).json({ error: 'title は必須です' });
        if (t.length > 200) return res.status(400).json({ error: 'title は200文字以内にしてください' });

        const start = toSqlDatetime(startAt);
        const end = toSqlDatetime(endAt);
        if (!start) return res.status(400).json({ error: 'startAt の形式が不正です (YYYY-MM-DDTHH:mm)' });
        if (!end) return res.status(400).json({ error: 'endAt の形式が不正です (YYYY-MM-DDTHH:mm)' });
        if (end < start) return res.status(400).json({ error: 'endAt は startAt 以降にしてください' });

        let pid = null;
        if (placeId !== undefined && placeId !== null && placeId !== '') {
            pid = Number(placeId);
            if (!Number.isInteger(pid) || pid <= 0) {
                return res.status(400).json({ error: 'placeId が不正です' });
            }
        }

        let img = null;
        if (image !== undefined && image !== null) {
            if (typeof image !== 'string' || !image.startsWith('data:image/')) {
                return res.status(400).json({ error: 'image は画像のDataURLかnullにしてください' });
            }
            img = image;
        }

        const [result] = await pool.query(
            'INSERT INTO events (title, start_at, end_at, place_id, image) VALUES (?, ?, ?, ?, ?)',
            [t, start, end, pid, img]
        );
        res.json({ id: result.insertId });
    } catch (err) {
        // 存在しない placeId (外部キー違反)
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ error: '指定された placeId の施設が存在しません' });
        }
        console.error('POST /events error:', err);
        res.status(500).json({ error: 'イベントの登録に失敗しました' });
    }
});

// ------------------------------------------------------------
// DELETE /routes/events/:id
// ------------------------------------------------------------
router.delete('/:id', async (req, res) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({ error: 'id が不正です' });
        }
        const [result] = await pool.query('DELETE FROM events WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'イベントが存在しません' });
        }
        res.json({ ok: true });
    } catch (err) {
        console.error('DELETE /events error:', err);
        res.status(500).json({ error: 'イベントの削除に失敗しました' });
    }
});

module.exports = router;