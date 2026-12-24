'use strict';

const { execFileSync } = require('node:child_process');

class SqliteCliDatabase {
  constructor(file) {
    this.file = file;
  }

  // Each CLI call opens its own connection. The server suite exercises actual rollback.
  async withTransactionAsync(work) { await work(); }
  async withExclusiveTransactionAsync(work) { await work(this); }

  async execAsync(sql) {
    this.execute(sql);
  }

  async runAsync(sql, ...params) {
    return this.query(bindParams(sql, params) + ' ; SELECT changes() AS changes')[0];
  }

  async getFirstAsync(sql, ...params) {
    return this.query(bindParams(sql, params))[0] ?? null;
  }

  async getAllAsync(sql, ...params) {
    return this.query(bindParams(sql, params));
  }

  execute(sql) {
    execFileSync('sqlite3', ['-batch', this.file, sql], { stdio: 'pipe' });
  }

  query(sql) {
    const output = execFileSync('sqlite3', ['-json', this.file, sql], {
      encoding: 'utf8',
    }).trim();
    return output ? JSON.parse(output) : [];
  }
}

function bindParams(sql, params) {
  const values = Array.isArray(params[0]) ? params[0] : params;
  let index = 0;
  const bound = sql.replace(/\?/g, () => toSqlLiteral(values[index++]));
  if (index !== values.length) throw new Error('SQL parameter count mismatch');
  return bound;
}

function toSqlLiteral(value) {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  return `'${String(value).replaceAll("'", "''")}'`;
}

module.exports = { SqliteCliDatabase };
