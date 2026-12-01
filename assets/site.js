// Site behaviour: footer year, the dot-matrix name, and the experience timeline.
// Pages work without it; it only adds decoration and keeps the year current.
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
        Y: ["#...#", "#...#", ".#.#.", "..#..", "..#..", "..#..", "..#.."],
        " ": [".....", ".....", ".....", ".....", ".....", ".....", "....."],
    };
    const SVG = "http://www.w3.org/2000/svg";

    // ---- Footer year ----------------------------------------------------
    // The HTML says 2026 as a fallback; this keeps it current.
    document.querySelectorAll(".js-year").forEach((el) => {
        el.textContent = new Date().getFullYear();
    });

    document.querySelectorAll("svg.dotname[data-text]").forEach((svg) => {
        const text = svg.dataset.text.toUpperCase();
        const pad = 2, rows = 7 + 2;
        const cols = text.length * 6 - 1 + pad * 2;
        svg.setAttribute("viewBox", `0 0 ${cols} ${rows}`);
        svg.setAttribute("role", "img");
        svg.setAttribute("aria-label", text);
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                const gx = x - pad, gy = y - 1;
                let on = false;
                if (gy >= 0 && gy < 7 && gx >= 0) {
                    const glyph = GLYPHS[text[Math.floor(gx / 6)]];
                    const cx = gx % 6;
                    on = !!glyph && cx < 5 && glyph[gy][cx] === "#";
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
    // <div class="timeline" role="group" data-from="2022-01" data-to="2027-12">
    //   <a class="tl-row" href="#id"><span>Label</span>
    //     <div class="tl-track"><span class="tl-bar" data-start="2024-06" data-end="2026-03"></span></div>
    //   </a>
    // </div>
    // Months are inclusive. Bars that start after today are drawn dotted;
    // bars that run past data-to get an arrow.
    const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const toIndex = (ym) => { const [y, m] = ym.split("-").map(Number); return y * 12 + (m - 1); };
    const fmt = (ym) => { const [y, m] = ym.split("-").map(Number); return `${MONTHS[m - 1]} ${y}`; };

    document.querySelectorAll(".timeline[data-from][data-to]").forEach((tl) => {
        const from = toIndex(tl.dataset.from);
        const to = toIndex(tl.dataset.to);
        const span = to - from;
        const today = new Date();
        const now = today.getFullYear() * 12 + today.getMonth();
        const frac = (i) => Math.min(1, Math.max(0, (i - from) / span));

        tl.querySelectorAll(".tl-bar[data-start]").forEach((bar) => {
            const s = toIndex(bar.dataset.start);
            const e = toIndex(bar.dataset.end) + 1;
            bar.style.setProperty("--s", frac(s));
            bar.style.setProperty("--e", frac(e));
            if (s > now) bar.classList.add("future");
            if (e > to) bar.classList.add("open");
            const row = bar.closest(".tl-row");
            if (row && !row.title) row.title = `${fmt(bar.dataset.start)} – ${fmt(bar.dataset.end)}`;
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
            const s = frac(now + today.getDate() / 31);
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
})();
