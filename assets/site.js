// Site behaviour: the light/dark toggle, footer year, dot-matrix name,
// experience timeline, and the courses page's prerequisite map.
// Pages still read fine without it; it adds the visuals and the toggle.
(function () {
    "use strict";

    // ---- Dot-matrix name -------------------------------------------------
    // <svg class="dotname" data-text="ADITYA PATIL"></svg>
    // 5x7 glyphs. Add a letter here if you change the text.
    const GLYPHS = {
        A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
        D: ["####.", "#...#", "#...#", "#...#", "#...#", "#...#", "####."],
        I: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "#####"],
        L: ["#....", "#....", "#....", "#....", "#....", "#....", "#####"],
        P: ["####.", "#...#", "#...#", "####.", "#....", "#....", "#...."],
        T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
        Y: ["#...#", ".#.#.", "..#..", "..#..", "..#..", "..#..", "..#.."],
        " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
    };
    const GW = 5, GH = 7;   // glyph width and height in dots
    const SVG = "http://www.w3.org/2000/svg";

    // ---- Light/dark toggle ----------------------------------------------
    // A small script in each page's <head> applies a saved choice before the
    // page draws. This wires up the button: it shows the theme it will switch
    // to, and the choice is remembered on this device.
    const root = document.documentElement;
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
    const current = () => root.dataset.theme || (systemDark.matches ? "dark" : "light");
    const toggles = document.querySelectorAll(".theme-toggle");
    const label = () => {
        const next = current() === "dark" ? "light" : "dark";
        toggles.forEach((btn) => {
            btn.textContent = next === "dark" ? "Dark" : "Light";
            btn.setAttribute("aria-label", `Switch to ${next} mode`);
        });
    };
    toggles.forEach((btn) => {
        btn.hidden = false;
        btn.addEventListener("click", () => {
            const next = current() === "dark" ? "light" : "dark";
            root.dataset.theme = next;
            try { localStorage.setItem("theme", next); } catch (e) { /* private mode: still switches */ }
            label();
        });
    });
    systemDark.addEventListener("change", label);
    label();

    // ---- Footer year ----------------------------------------------------
    // The HTML says 2026 as a fallback; this keeps it current.
    document.querySelectorAll(".js-year").forEach((el) => {
        el.textContent = new Date().getFullYear();
    });

    document.querySelectorAll("svg.dotname[data-text]").forEach((svg) => {
        const text = svg.dataset.text.toUpperCase();
        const pad = 2, rows = GH + 2;
        const cols = text.length * (GW + 1) - 1 + pad * 2;
        svg.setAttribute("viewBox", `0 0 ${cols} ${rows}`);
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", text);
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const gx = x - pad, gy = y - 1;
                let on = false;
                if (gy >= 0 && gy < GH && gx >= 0) {
                    const glyph = GLYPHS[text[Math.floor(gx / (GW + 1))]];
                    const cx = gx % (GW + 1);
                    on = !!glyph && cx < GW && glyph[gy][cx] === "#";
                }
                const c = document.createElementNS(SVG, "circle");
                c.setAttribute("cx", x + 0.5);
                c.setAttribute("cy", y + 0.5);
                c.setAttribute("r", on ? 0.36 : 0.14);
                c.setAttribute("class", on ? "on" : "off");
                svg.appendChild(c);
            }
        }
    });

    // ---- Experience timeline ---------------------------------------------
    // One lane per group; each bar is a link to its entry below:
    // <div class="timeline" role="group" data-from="2019-01" data-to="2027-12">
    //   <div class="tl-row"><span>Research</span><div class="tl-track">
    //     <a class="tl-bar" href="#id" data-start="2024-06" data-end="2026-03" data-label="UCLA · LLM Research"></a>
    //   </div></div>
    // </div>
    // Months are inclusive: a bar runs from the start of its first month to
    // the end of its last. If any other bar on the timeline ends the month
    // this one starts (or starts the month it ends), the two meet in the
    // middle of that month instead of overlapping. Bars that still overlap are stacked
    // in thin tracks within the lane. Bars that start after today are drawn
    // dotted, bars in progress are solid up to today and dotted after, and
    // bars that run past data-to get an arrow. Pointing at a bar shows its
    // name and dates in the .tl-caption line under the timeline; pointing
    // anywhere else in a lane lists that lane's entries there instead, one
    // per line, oldest first.
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const toIndex = (ym) => { const [y, m] = ym.split("-").map(Number); return y * 12 + (m - 1); };
    const fmt = (ym) => { const [y, m] = ym.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };

    document.querySelectorAll(".timeline[data-from][data-to]").forEach((tl) => {
        const from = toIndex(tl.dataset.from);
        const to = toIndex(tl.dataset.to);
        const span = to - from;
        const today = new Date();
        const now = today.getFullYear() * 12 + today.getMonth();
        const nowPos = now + today.getDate() / 31;   // today, as a fractional month
        const frac = (i) => Math.min(1, Math.max(0, (i - from) / span));
        const caption = tl.parentElement.querySelector(".tl-caption");
        const hint = caption && caption.textContent;

        // Caption state: the lane the pointer is over (kept while it crosses
        // the gaps between lanes) and the bar being pointed at or focused.
        let laneText = null;
        const rest = () => { if (caption) caption.textContent = laneText || hint; };
        tl.addEventListener("mouseleave", () => { laneText = null; rest(); });

        const allBars = [...tl.querySelectorAll(".tl-bar[data-start]")];
        const shares = (bar, mine, theirs) => allBars.some((o) => o !== bar && o.dataset[theirs] === bar.dataset[mine]);
        tl.querySelectorAll(".tl-track").forEach((track) => {
            const bars = [...track.querySelectorAll(".tl-bar[data-start]")];
            const lanes = [];   // end of the last bar in each stacked track
            bars.map((bar) => {
                const s = toIndex(bar.dataset.start) + (shares(bar, "start", "end") ? 0.5 : 0);
                const e = toIndex(bar.dataset.end) + (shares(bar, "end", "start") ? 0.5 : 1);
                return { bar, s, e };
            }).sort((x, y) => x.s - y.s).forEach(({ bar, s, e }) => {
                bar.style.setProperty("--s", frac(s));
                bar.style.setProperty("--e", frac(e));
                let k = lanes.findIndex((end) => end <= s);
                if (k < 0) { k = lanes.length; lanes.push(e); } else lanes[k] = e;
                bar.style.setProperty("--k", k);
                if (toIndex(bar.dataset.start) > now) {
                    bar.classList.add("future");
                } else if (nowPos < e) {
                    // In progress: solid up to today, dotted after. --cut is how far
                    // along the bar today falls (0 to 1).
                    const cut = (frac(nowPos) - frac(s)) / (frac(e) - frac(s));
                    bar.classList.add("current");
                    bar.style.setProperty("--cut", Math.min(1, Math.max(0, cut)));
                }
                if (e > to) bar.classList.add("open");
                const text = `${bar.dataset.label || ""}: ${fmt(bar.dataset.start)} – ${fmt(bar.dataset.end)}`;
                bar.title = text;
                bar.setAttribute("aria-label", text);
                if (caption) {
                    const show = () => { caption.textContent = text; };
                    bar.addEventListener("mouseenter", show);
                    bar.addEventListener("focus", show);
                    bar.addEventListener("mouseleave", rest);
                    bar.addEventListener("blur", rest);
                }
            });
            const row = track.parentElement;
            row.style.setProperty("--n", Math.max(1, lanes.length));
            // Labels padded to the same width so the dates line up.
            const sorted = [...bars].sort((a, b) => toIndex(a.dataset.start) - toIndex(b.dataset.start));
            const width = Math.max(...sorted.map((b) => b.dataset.label.length));
            const list = sorted.map((b) => `${b.dataset.label.padEnd(width)}   ${fmt(b.dataset.start)} – ${fmt(b.dataset.end)}`).join("\n");
            row.addEventListener("mouseenter", () => { laneText = list; rest(); });
        });


        // Year labels on top, a "now" label underneath, and faint vertical lines.
        const axisRow = (cls) => {
            const row = document.createElement("div");
            row.className = "tl-row axis " + cls;
            row.setAttribute("aria-hidden", "true");
            row.innerHTML = "<span></span><div class='tl-track'></div>";
            return row;
        };
        const top = axisRow("top"), bottom = axisRow("bottom");
        const overlay = document.createElement("div");
        overlay.className = "tl-ticks";
        overlay.setAttribute("aria-hidden", "true");

        const firstYear = Math.ceil(from / 12);
        for (let y = firstYear; y * 12 < to; y++) {
            const s = frac(y * 12);
            const label = document.createElement("span");
            label.className = "tl-tick";
            label.style.setProperty("--s", s);
            label.textContent = y;
            top.lastChild.appendChild(label);
            const line = document.createElement("i");
            line.style.setProperty("--s", s);
            overlay.appendChild(line);
        }
        if (now >= from && now <= to) {
            const s = frac(nowPos);
            const line = document.createElement("i");
            line.className = "now";
            line.style.setProperty("--s", s);
            overlay.appendChild(line);
            const label = document.createElement("span");
            label.className = "tl-tick now";
            label.style.setProperty("--s", s);
            label.textContent = "Now";
            bottom.lastChild.appendChild(label);
        }

        tl.prepend(top);
        tl.append(bottom, overlay);
    });

    // ---- Prerequisite map (courses page) ---------------------------------
    // Built from the course list. A course entry can name the courses it
    // required, by their code as shown on the page:
    //   <details class="entry" data-req="COM SCI 32, MATH 61" data-rec="COM SCI 35L">
    // data-req is required, data-rec is recommended. UCLA courses go in one row
    // per term; a high school course shows up (in an "AP" row) only if a UCLA
    // course names it. A repeated course (like 199) gets a box in each term it
    // was taken; lines to it start from its first term. Lines implied by a
    // longer chain are left out to keep it readable.
    const prereq = document.querySelector("section.prereq");
    const pqMap = prereq && prereq.querySelector(".pq-map");
    if (pqMap) {
        const SEASON = { Winter: 0, Spring: 1, Summer: 2, Fall: 3 };
        const SEASON_TAG = ["WI", "SP", "SU", "FA"];
        const SHORT = [[/^COM SCI /, "CS "], [/^EC ENGR /, "ECE "], [/^PHYSICS /, "PHYS "], [/^LIFESCI /, "LS "]];
        const MEASURE = 76;    // page text width, in ch (--measure in style.css)
        const LABEL_W = 6;     // width of the term column, in ch
        const PITCH = 2.5;     // distance between rows, in line heights
        const list = (s) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);

        // 1. Courses. Each entry gets an id (repeats get -2, -3) to link to.
        const all = [];
        const courses = new Map();   // code -> first entry with that code
        const repeats = {};
        document.querySelectorAll("details.entry").forEach((el, i) => {
            const spans = el.querySelectorAll("summary > span");
            const code = spans[0].textContent.trim();
            const when = spans[2].textContent.trim();
            const m = when.match(/^(Winter|Spring|Summer|Fall) (\d{4})$/);
            repeats[code] = (repeats[code] || 0) + 1;
            if (!el.id) el.id = "course-" + code.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")
                + (repeats[code] > 1 ? "-" + repeats[code] : "");
            let label = code;
            SHORT.forEach(([re, to]) => { label = label.replace(re, to); });
            const course = {
                id: el.id, code, el, label, order: i,
                title: `${spans[1].textContent.trim()} · ${when}`,
                term: m ? Number(m[2]) * 4 + SEASON[m[1]] : null,
                termTag: m ? SEASON_TAG[SEASON[m[1]]] + m[2].slice(2) : "AP",
                req: list(el.dataset.req), rec: list(el.dataset.rec),
            };
            all.push(course);
            if (!courses.has(code)) courses.set(code, course);
        });

        // 2. Lines between courses on the map
        let edges = [];
        all.forEach((c) => {
            if (c.term === null) return;
            c.req.forEach((p) => courses.has(p) && edges.push({ from: courses.get(p).id, to: c.id, rec: false }));
            c.rec.forEach((p) => courses.has(p) && edges.push({ from: courses.get(p).id, to: c.id, rec: true }));
        });
        const shown = all.filter((c) => c.term !== null || edges.some((e) => e.from === c.id));
        // Drop a line when another chain of required courses already connects the two
        const reqOut = (id, skip) => edges.filter((e) => !e.rec && e.from === id && e !== skip).map((e) => e.to);
        const reaches = (from, to, skip) => {
            const seen = new Set(), stack = reqOut(from, skip);
            while (stack.length) {
                const n = stack.pop();
                if (n === to) return true;
                if (!seen.has(n)) { seen.add(n); stack.push(...reqOut(n)); }
            }
            return false;
        };
        edges = edges.filter((e) => !reaches(e.from, e.to, e));

        // 3. Rows: the AP row (if any) and then one per term
        const terms = [...new Set(shown.map((c) => c.term))].sort((a, b) => (a ?? -1) - (b ?? -1));
        const rows = terms.map(() => []);
        const item = new Map();   // entry id -> its box on the map
        shown.forEach((c) => {
            const r = terms.indexOf(c.term);
            const it = { course: c, row: r, w: c.label.length + 2, up: [], down: [], key: c.order };
            rows[r].push(it);
            item.set(c.id, it);
        });
        rows.forEach((row) => row.sort((a, b) => a.key - b.key));
        // Boxes for the same course in different terms are nudged into one
        // column (no line is drawn between them).
        shown.forEach((c) => {
            item.get(c.id).same = shown.filter((o) => o.code === c.code && o !== c).map((o) => item.get(o.id));
        });
        // Lines that skip rows pass through a zero-width waypoint in each row in
        // between, so they get their own lane instead of running behind a box.
        edges.forEach((e) => {
            const a = item.get(e.from), b = item.get(e.to);
            e.path = [a];
            for (let r = a.row + 1; r < b.row; r++) {
                const d = { row: r, w: 0, up: [], down: [], dummy: true };
                rows[r].push(d);
                e.path.push(d);
            }
            e.path.push(b);
            for (let i = 1; i < e.path.length; i++) {
                e.path[i - 1].down.push(e.path[i]);
                e.path[i].up.push(e.path[i - 1]);
            }
        });

        // 4. Order each row to keep crossings low (barycenter sweeps)
        const pos = (row) => row.forEach((it, i) => { it.pos = (i + 0.5) / row.length; });
        const bary = (it, nbrs) => {
            nbrs = nbrs.concat(it.same || []);
            return nbrs.length ? nbrs.reduce((s, n) => s + n.pos, 0) / nbrs.length : it.pos;
        };
        const crossings = () => {
            let n = 0;
            rows.forEach((row) => {
                const segs = [];
                row.forEach((a) => a.down.forEach((b) => segs.push([a.pos, b.pos])));
                for (let i = 0; i < segs.length; i++)
                    for (let j = i + 1; j < segs.length; j++)
                        if ((segs[i][0] - segs[j][0]) * (segs[i][1] - segs[j][1]) < 0) n++;
            });
            return n;
        };
        rows.forEach(pos);
        rows.forEach((row) => row.forEach((it) => { if (it.dummy) it.pos = bary(it, it.up); }));
        rows.forEach((row) => { row.sort((a, b) => a.pos - b.pos); pos(row); });
        let best = rows.map((r) => r.slice()), bestN = crossings();
        for (let pass = 0; pass < 24; pass++) {
            const down = pass % 2 === 0;
            const order = down ? rows.map((_, i) => i).slice(1) : rows.map((_, i) => i).reverse().slice(1);
            order.forEach((r) => {
                rows[r].forEach((it) => { it.k = bary(it, down ? it.up : it.down); });
                rows[r].sort((a, b) => a.k - b.k);
                pos(rows[r]);
            });
            const n = crossings();
            if (n < bestN) { bestN = n; best = rows.map((r) => r.slice()); }
        }
        best.forEach((row, r) => { rows[r] = row; pos(row); });

        // 5. Horizontal positions: pull each box toward its neighbors in the rows
        // above and below, keeping row order, a minimum gap, and the page width
        // (isotonic regression with bounds). Rows too full to fit widen the map.
        const gap = (a, b) => (a.w + b.w) / 2 + (a.dummy || b.dummy ? 1 : 2);
        rows.forEach((row) => {
            let off = 0;
            row.forEach((it, i) => { if (i) off += gap(row[i - 1], it); it.off = off; });
        });
        // Room a row's first/last item needs from the map's edge. Lines have no
        // width, so keep them 1ch in or the scroll box clips half the stroke.
        const edge = (it) => Math.max(it.w / 2, 1);
        const span = (row) => row[row.length - 1].off + edge(row[0]) + edge(row[row.length - 1]);
        const area = Math.max(MEASURE - LABEL_W, ...rows.map(span));
        const place = (row, want) => {
            const lo = edge(row[0]), hi = area - edge(row[row.length - 1]) - row[row.length - 1].off;
            const blocks = [];
            row.forEach((it) => {
                blocks.push({ sum: want(it) - it.off, n: 1 });
                while (blocks.length > 1) {
                    const b = blocks[blocks.length - 1], a = blocks[blocks.length - 2];
                    if (a.sum / a.n <= b.sum / b.n) break;
                    a.sum += b.sum; a.n += b.n; blocks.pop();
                }
            });
            let i = 0;
            blocks.forEach((b) => {
                const y = Math.min(hi, Math.max(lo, b.sum / b.n));
                for (let k = 0; k < b.n; k++, i++) row[i].x = y + row[i].off;
            });
        };
        rows.forEach((row) => place(row, () => area / 2));
        for (let pass = 0; pass < 80; pass++) {
            const order = pass % 2 ? rows.slice().reverse() : rows;
            order.forEach((row) => place(row, (it) => {
                const n = it.up.concat(it.down, it.same || []);
                return n.length ? n.reduce((s, o) => s + o.x, 0) / n.length : it.x;
            }));
        }
        rows.flat().forEach((it) => { it.x += LABEL_W; });
        const W = Math.ceil(LABEL_W + area), H = (rows.length - 1) * PITCH + 1;

        // 6. Draw: lines in an SVG measured in ch / line heights, boxes as links
        pqMap.style.setProperty("--w", W);
        pqMap.style.setProperty("--h", H);
        const svg = document.createElementNS(SVG, "svg");
        svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
        svg.setAttribute("preserveAspectRatio", "none");
        svg.setAttribute("aria-hidden", "true");
        const top = (it) => it.row * PITCH;
        edges.forEach((e) => {
            let d = "";
            e.path.forEach((it, i) => {
                if (i === 0) { d += `M${it.x},${top(it) + 1}`; return; }
                const prev = e.path[i - 1], y0 = top(prev) + 1, y1 = top(it), mid = (y0 + y1) / 2;
                d += ` C${prev.x},${mid} ${it.x},${mid} ${it.x},${y1}`;
                if (it.dummy) d += ` L${it.x},${y1 + 1}`;
            });
            const path = document.createElementNS(SVG, "path");
            path.setAttribute("d", d);
            path.setAttribute("vector-effect", "non-scaling-stroke");
            if (e.rec) path.classList.add("rec");
            e.el = path;
            svg.appendChild(path);
        });
        pqMap.appendChild(svg);
        terms.forEach((t, r) => {
            const tag = document.createElement("span");
            tag.className = "pq-term";
            tag.style.setProperty("--y", r * PITCH);
            tag.textContent = rows[r].find((it) => !it.dummy).course.termTag;
            pqMap.appendChild(tag);
        });
        item.forEach((it) => {
            const a = document.createElement("a");
            a.className = "pq-node" + (it.course.term === null ? " credit" : "");
            a.href = "#" + it.course.el.id;
            a.title = it.course.title;
            a.textContent = it.course.label;
            a.style.setProperty("--x", it.x - it.w / 2);
            a.style.setProperty("--y", top(it));
            a.style.setProperty("--nw", it.w);
            it.el = a;
            pqMap.appendChild(a);

            // Trace: light up everything this course depends on and leads to
            const trace = (on) => {
                pqMap.classList.toggle("tracing", on);
                if (!on) return pqMap.querySelectorAll(".on").forEach((n) => n.classList.remove("on"));
                const walk = (id, dir, seen) => {
                    seen.add(id);
                    edges.forEach((e) => {
                        const [here, next] = dir === "up" ? [e.to, e.from] : [e.from, e.to];
                        if (here !== id) return;
                        e.el.classList.add("on");
                        if (!seen.has(next)) walk(next, dir, seen);
                    });
                    return seen;
                };
                const lit = new Set([...walk(it.course.id, "up", new Set()), ...walk(it.course.id, "down", new Set())]);
                lit.forEach((id) => item.get(id).el.classList.add("on"));
            };
            a.addEventListener("mouseenter", () => trace(true));
            a.addEventListener("mouseleave", () => trace(false));
            a.addEventListener("focus", () => trace(true));
            a.addEventListener("blur", () => trace(false));
            a.addEventListener("click", () => { it.course.el.open = true; });
        });
        prereq.hidden = false;
    }
})();
