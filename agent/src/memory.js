// Long-term memory of one learner. Same shape as the web app's export (v:1, ans, order, drills, days),
// so a tester can import their browser history with `pangan-coach --import file.json`.
// Adds `notes`: short observations the agent itself chose to remember.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TAGS, NODES, DIR, BINS, DRILL_STEPS, today, addDays } from './engine.js';

export const HOME = () => process.env.PANGAN_HOME || path.join(os.homedir(), '.pangan');
const fresh = () => ({ v: 1, ans: {}, order: [], drills: {}, days: {}, notes: [] });

export class Memory {
  constructor(user = 'me', { file, persist = true } = {}) {
    this.user = user; this.persist = persist; this.clock = () => Date.now();
    this.file = file || path.join(HOME(), `${user.replace(/[^\w-]/g, '_')}.json`);
    this.P = fresh();
    if (persist && fs.existsSync(this.file)) this.P = Object.assign(fresh(), JSON.parse(fs.readFileSync(this.file, 'utf8')));
  }
  save() {
    if (!this.persist) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.P, null, 1));
  }
  importWeb(txt) {
    const o = JSON.parse(txt);
    if (!o || o.v !== 1 || typeof o.ans !== 'object') throw new Error('不是盘感导出的数据文件');
    this.P = Object.assign(fresh(), { ans: o.ans, order: o.order || Object.keys(o.ans), drills: o.drills || {}, days: o.days || {} }, { notes: this.P.notes });
    this.save();
  }

  settled() { return this.P.order.map(id => this.P.ans[id]).filter(a => a && a.settled); }
  errorList() {
    const m = {};
    this.P.order.forEach(id => { const a = this.P.ans[id]; if (!a || !a.review) return; a.review.error_tags.forEach(t => { m[t] = m[t] || { tag: t, name: TAGS[t].n, n: 0 }; m[t].n++; }); });
    return Object.values(m).sort((a, b) => b.n - a.n);
  }
  dueDrills(d = today(this.clock())) { return Object.values(this.P.drills).filter(x => x.due <= d).map(x => ({ ...x, name: TAGS[x.tag].n })); }

  /** compact view the agent reads before deciding what to train */
  profile(D) {
    const s = this.settled(), last = s.slice(-20);
    const calib = BINS.map(([lo, hi]) => { const b = s.filter(a => a.conf >= lo && (hi === 95 ? a.conf <= hi : a.conf < hi)); return { bin: `${lo}–${hi}%`, n: b.length, hit_rate: b.length ? +(b.reduce((t, a) => t + a.correct, 0) / b.length).toFixed(2) : null }; });
    return {
      answered: this.P.order.length, settled: s.length,
      accuracy: s.length ? +(s.reduce((t, a) => t + a.correct, 0) / s.length).toFixed(2) : null,
      brier_last20: last.length ? +(last.reduce((t, a) => t + a.brier, 0) / last.length).toFixed(4) : null,
      calibration: calib,
      top_errors: this.errorList().slice(0, 3),
      due_drills: this.dueDrills(),
      recent: this.P.order.slice(-8).map(id => { const a = this.P.ans[id], q = D.byId[id]; return q && a ? { qid: id, title: q.title.slice(0, 28), judged: DIR[a.dir], conf: a.conf, result: a.settled ? (a.correct ? '对' : '错') : '未对账', tags: a.review ? a.review.error_tags : [] } : null; }).filter(Boolean),
      notes: this.P.notes.slice(-10)
    };
  }

  recordAnswer(a) { this.P.ans[a.qid] = a; this.P.order.push(a.qid); this.P.days[a.day] = (this.P.days[a.day] || 0) + 1; this.save(); }
  recordReview(qid, review, src) {
    const a = this.P.ans[qid]; a.review = review; a.reviewSrc = src;
    review.error_tags.forEach(t => { if (!this.P.drills[t]) this.P.drills[t] = { tag: t, step: 0, due: addDays(today(this.clock()), DRILL_STEPS[0]) }; });
    if (a.drill && this.P.drills[a.drill]) { const d = this.P.drills[a.drill], ok = review.verdict === '对'; d.step = ok ? Math.min(d.step + 1, DRILL_STEPS.length - 1) : 0; d.due = addDays(today(this.clock()), DRILL_STEPS[d.step]); d.lastOk = ok; }
    this.save();
  }
  addNote(text) {
    const t = String(text).trim().slice(0, 120); if (!t) return false;
    if (this.P.notes.some(n => n.text === t)) return false;
    this.P.notes.push({ day: today(this.clock()), text: t }); this.P.notes = this.P.notes.slice(-30); this.save(); return true;
  }
}
export { NODES };
