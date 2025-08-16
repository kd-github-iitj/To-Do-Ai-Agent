import { pool } from "../db/index.js";

export async function getAllTodos() {
  const res = await pool.query('SELECT id, task, created_at FROM todos ORDER BY id');
  return res.rows;
}

export async function createTodo(task) {
  const res = await pool.query(
    'INSERT INTO todos(task, created_at) VALUES($1, now()) RETURNING id, task',
    [task]
  );
  return res.rows[0];
}

export async function searchTodos(query) {
  const q = `%${query}%`;
  const res = await pool.query(
    'SELECT id, task, created_at FROM todos WHERE task ILIKE $1 ORDER BY id',
    [q]
  );
  return res.rows;
}

export async function deleteTodoById(id) {
  const res = await pool.query(
    'DELETE FROM todos WHERE id = $1 RETURNING id, task',
    [id]
  );
  return res.rows[0] || null;
}
