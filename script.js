
// =====================================================
// 1. DOM HELPER
// =====================================================

// Shortcut to access an HTML element using its ID.
const $ = id => document.getElementById(id);


// =====================================================
// 2. GLOBAL SIMULATION VARIABLES
// =====================================================

let outcomes = [];
let idx = 0;

// 1-bit predictor state
let oneBit = false;

// 2-bit predictor state
// 00 = Strongly Not Taken
// 01 = Weakly Not Taken
// 10 = Weakly Taken
// 11 = Strongly Taken
let twoBit = 1;

let results = {};
let history = [];


// =====================================================
// 3. PREDEFINED BRANCH PATTERNS
// =====================================================

const presets = {
    loop: "TTTTN",
    alternating: "TNTNTNTN",
    mostly: "TTTTTTNTTTTTT",
    mostlyn: "NNNNNTNNNNNN",
    random: null
};


// =====================================================
// 4. INPUT CLEANING
// =====================================================

// Removes all characters except T and N.
function clean() {

    return $("pattern")
        .value
        .toUpperCase()
        .replace(/[^TN]/g, "");

}


// =====================================================
// 5. LOAD A PRESET PATTERN
// =====================================================

function loadPattern() {

    const selectedPreset = $("preset").value;

    // Generate a random sequence when Random is selected.
    if (selectedPreset === "random") {

        $("pattern").value = Array.from(
            { length: 24 },
            () => Math.random() < 0.7 ? "T" : "N"
        ).join("");

    }

    // Load predefined sequences.
    else if (selectedPreset !== "custom") {

        $("pattern").value = presets[selectedPreset];

    }

    outcomes = clean().split("");

    // Fallback if the input is empty.
    if (!outcomes.length) {

        outcomes = ["T", "N"];
        $("pattern").value = "TN";

    }

    reset(false);

}


// =====================================================
// 6. INITIALIZE PREDICTOR RESULTS
// =====================================================

// Each predictor has its own correct and incorrect counters.
function initResults() {

    results = {

        alwaysT: {
            c: 0,
            w: 0
        },

        alwaysN: {
            c: 0,
            w: 0
        },

        one: {
            c: 0,
            w: 0
        },

        two: {
            c: 0,
            w: 0
        }

    };

}


// =====================================================
// 7. RESET THE SIMULATION
// =====================================================

function reset(clearPattern = true) {

    // Reload branch sequence from the input.
    if (clearPattern) {

        outcomes = clean().split("");

        if (!outcomes.length) {
            outcomes = ["T", "N"];
        }

    }

    idx = 0;

    // Reset predictor states.
    oneBit = false;
    twoBit = 1;

    // Clear execution history.
    history = [];

    initResults();

    render();

}


// =====================================================
// 8. UPDATE PREDICTOR STATISTICS
// =====================================================

function predictUpdate(key, pred, actual) {

    const predictorResult = results[key];

    if (pred === actual) {
        predictorResult.c++;
    }
    else {
        predictorResult.w++;
    }

}


// =====================================================
// 9. EXECUTE NEXT BRANCH
// =====================================================

function next() {

    // Stop if all branches are processed.
    if (idx >= outcomes.length) {
        return;
    }

    const actual = outcomes[idx];


    // -------------------------------------------------
    // Always Taken Predictor
    // -------------------------------------------------

    predictUpdate("alwaysT", "T", actual);


    // -------------------------------------------------
    // Always Not Taken Predictor
    // -------------------------------------------------

    predictUpdate("alwaysN", "N", actual);


    // -------------------------------------------------
    // 1-bit Predictor
    // -------------------------------------------------

    const p1 = oneBit ? "T" : "N";

    predictUpdate("one", p1, actual);


    // -------------------------------------------------
    // 2-bit Saturating Counter Predictor
    // -------------------------------------------------

    const p2 = twoBit >= 2 ? "T" : "N";

    predictUpdate("two", p2, actual);


    // -------------------------------------------------
    // Save Branch Execution History
    // -------------------------------------------------

    history.push({

        actual,
        p1,
        p2,

        oneBitBefore: oneBit,
        twoBitBefore: twoBit,

        correct1: p1 === actual,
        correct2: p2 === actual

    });


    // -------------------------------------------------
    // Update Predictor States
    // -------------------------------------------------

    // 1-bit predictor follows the actual outcome.
    oneBit = actual === "T";


    // 2-bit counter moves toward the actual outcome.
    // Counter cannot go below 0 or above 3.
    twoBit = Math.max(
        0,
        Math.min(
            3,
            twoBit + (actual === "T" ? 1 : -1)
        )
    );


    // Move to the next branch.
    idx++;


    // Refresh the interface.
    render();


    // Display the latest branch result.
    const row = history.at(-1);

    $("status").innerHTML = `
        Branch <strong>${idx}</strong>:
        actual <strong>${actual === "T" ? "TAKEN" : "NOT TAKEN"}</strong>
        · 1-bit predicted ${row.p1}
        (${row.correct1 ? "correct" : "wrong"})
        · 2-bit predicted ${row.p2}
        (${row.correct2 ? "correct" : "wrong"})
    `;

}


// =====================================================
// 10. RUN COMPLETE SIMULATION
// =====================================================

// Execute all remaining branches automatically.
function runAll() {

    while (idx < outcomes.length) {
        next();
    }

}


// =====================================================
// 11. ACCURACY CALCULATION
// =====================================================

function pct(r) {

    const total = r.c + r.w;

    return total
        ? (r.c / total * 100).toFixed(1)
        : "—";

}


// =====================================================
// 12. CPI CALCULATION
// =====================================================

function cpi(r) {

    const total = outcomes.length || 1;

    return (
        r.w / total *
        ($("penalty").value || 10) *
        ($("branchRate").value || 20) / 100
    ).toFixed(3);

}


// =====================================================
// 13. MAIN RENDER FUNCTION
// =====================================================

function render() {

    const penalty = Number($("penalty").value) || 10;
    const br = Number($("branchRate").value) || 20;


    // -------------------------------------------------
    // Performance Metric Data
    // -------------------------------------------------

    const metricData = [

        [
            "Branches Simulated",
            idx,
            `of ${outcomes.length}`
        ],

        [
            "Correct (2-bit)",
            results.two.c,
            `${pct(results.two)}% accuracy`
        ],

        [
            "Mispredictions (2-bit)",
            results.two.w,
            `${(idx ? results.two.w / idx * 100 : 0).toFixed(1)}% miss rate`
        ],

        [
            "Cycles Lost (2-bit)",
            results.two.w * penalty,
            `${penalty} cycle penalty / miss`
        ],

        [
            "Estimated Extra CPI",
            idx
                ? ((results.two.w / idx) * (br / 100) * penalty).toFixed(3)
                : "0.000",
            `${br}% branches/instructions`
        ]

    ];


    // -------------------------------------------------
    // Render Metric Cards
    // -------------------------------------------------

    $("metrics").innerHTML = metricData.map(m => `

        <div class="metric">

            <div class="label">
                ${m[0]}
            </div>

            <div class="value">
                ${m[1]}
            </div>

            <div class="sub">
                ${m[2]}
            </div>

        </div>

    `).join("");


    // -------------------------------------------------
    // Render Branch Trace
    // -------------------------------------------------

    $("trace").innerHTML = outcomes.map((x, i) => {

        const h = history[i];

        let cls = x.toLowerCase();

        if (h) {
            cls += h.correct2 ? " correct" : " wrong";
        }

        if (i === idx) {
            cls += " current";
        }

        return `
            <div class="bit ${cls}"
                 title="Branch ${i + 1}">
                ${x}
            </div>
        `;

    }).join("");


    // -------------------------------------------------
    // Render 2-bit Predictor States
    // -------------------------------------------------

    const states = ["00", "01", "10", "11"];

    const labels = [
        "Strong N",
        "Weak N",
        "Weak T",
        "Strong T"
    ];

    $("fsm").innerHTML = states.map((s, i) => `

        <div class="state ${i === twoBit ? "active" : ""}">

            <b>${s}</b>

            ${labels[i]}

        </div>

    `).join("");


    // Current predictor state information.
    $("stateInfo").innerText = `
        Current state: ${labels[twoBit]}
        (${states[twoBit]}) ·
        Predicts ${twoBit >= 2 ? "Taken (T)" : "Not Taken (N)"}
    `;


    // -------------------------------------------------
    // Predictor Comparison Table
    // -------------------------------------------------

    const names = [

        ["alwaysT", "Always Taken"],
        ["alwaysN", "Always Not Taken"],
        ["one", "1-bit Predictor"],
        ["two", "2-bit Saturating"]

    ];


    $("results").innerHTML = names.map(([k, n]) => {

        const r = results[k];

        const total = r.c + r.w;
        const acc = pct(r);

        const lost = r.w * penalty;

        const extra = total
            ? ((r.w / total) * (br / 100) * penalty).toFixed(3)
            : "0.000";


        return `

            <tr>

                <td>
                    <strong>${n}</strong>
                </td>

                <td>
                    ${r.c}
                </td>

                <td class="${r.w ? "bad" : ""}">
                    ${r.w}
                </td>

                <td>

                    ${acc === "—" ? "—" : acc + "%"}

                    <div class="bar">

                        <span style="
                            width:${acc === "—" ? 0 : acc}%;
                        ">
                        </span>

                    </div>

                </td>

                <td>
                    ${lost}
                </td>

                <td>
                    ${extra}
                </td>

            </tr>

        `;

    }).join("");


    // -------------------------------------------------
    // Performance Summary
    // -------------------------------------------------

    if (idx === outcomes.length && idx > 0) {

        const best = names
            .map(([k, n]) => ({
                n,
                a: results[k].c / (idx || 1)
            }))
            .sort((a, b) => b.a - a.a)[0];


        $("notes").innerHTML = `

            Simulation completed with
            <strong>${idx} branches</strong>.

            Best predictor on this pattern:
            <strong>${best.n}</strong>
            (${(best.a * 100).toFixed(1)}% accuracy).

            The 2-bit predictor lost
            <strong>${results.two.w * penalty} cycles</strong>
            due to mispredictions.

            Extra CPI is estimated as
            branch frequency × miss rate × penalty.

            This is a simplified educational CPU model.

        `;

    }
    else {

        $("notes").textContent =
            "Step through the branch trace or run it all. " +
            "The comparison updates after every branch.";

    }

}

// =====================================================
// 14. ADDITIONAL VISUALIZATIONS
// =====================================================

function renderExtraVisuals() {

    // State machine labels.
    const st = ["00", "01", "10", "11"];

    const labels = [
        "Strongly Not Taken",
        "Weakly Not Taken",
        "Weakly Taken",
        "Strongly Taken"
    ];

    const state = twoBit;

    // Predictor graph colors.
    const colors = [
        "#a78bfa",
        "#eab308",
        "#f97316",
        "#60a5fa"
    ];


    // -------------------------------------------------
    // Create FSM Diagram Nodes
    // -------------------------------------------------

    const circles = st.map((x, i) => `

        <circle
            cx="${92 + i * 145}"
            cy="116"
            r="37"
            fill="${i === state ? "#3864e8" : "#111a2b"}"
            stroke="#a5b3c8"
            stroke-width="2"
        />

        <text
            x="${92 + i * 145}"
            y="113"
            text-anchor="middle"
            fill="#fff"
            font-size="18"
            font-weight="bold"
        >
            ${x}
        </text>

        <text
            x="${92 + i * 145}"
            y="132"
            text-anchor="middle"
            fill="#c9d5e7"
            font-size="10"
        >
            ${["Strong N", "Weak N", "Weak T", "Strong T"][i]}
        </text>

    `).join("");


    // -------------------------------------------------
    // Render State Machine Diagram
    // -------------------------------------------------

    $("fsmDiagram").innerHTML = `

        <svg viewBox="0 0 620 245">

            <rect
                x="12"
                y="40"
                width="280"
                height="160"
                rx="16"
                fill="#3a1b2a"
                opacity=".5"
            />

            <rect
                x="328"
                y="40"
                width="280"
                height="160"
                rx="16"
                fill="#15372f"
                opacity=".5"
            />

            <text
                x="152"
                y="24"
                text-anchor="middle"
                fill="#ff9cab"
                font-size="13"
            >
                Predict Not Taken
            </text>

            <text
                x="470"
                y="24"
                text-anchor="middle"
                fill="#9affd0"
                font-size="13"
            >
                Predict Taken
            </text>

            ${circles}

            <text
                x="92"
                y="224"
                text-anchor="middle"
                fill="#9aabc7"
                font-size="11"
            >
                N stays at 00
            </text>

            <text
                x="237"
                y="224"
                text-anchor="middle"
                fill="#9aabc7"
                font-size="11"
            >
                T/N switch weak states
            </text>

            <text
                x="527"
                y="224"
                text-anchor="middle"
                fill="#9aabc7"
                font-size="11"
            >
                T stays at 11
            </text>

        </svg>

    `;


    // -------------------------------------------------
    // Render Branch Prediction Boxes
    // -------------------------------------------------

    $("predStrip").innerHTML = history.map((h, i) => `

        <div class="predbox ${h.correct2 ? "correct" : "wrong"}">

            <small>
                Branch ${i + 1}
            </small>

            <b>
                ${h.actual}
            </b>

            <small>
                2-bit: ${h.p2}
                ${h.correct2 ? "✓" : "✗"}
            </small>

        </div>

    `).join("");


    // -------------------------------------------------
    // Misprediction Graph Configuration
    // -------------------------------------------------

    const n = Math.max(1, outcomes.length);

    const w = 620;
    const h = 270;
    const pad = 42;


    // Predictor graph series.
    const alg = [

        ["alwaysT", "Always taken", colors[0]],
        ["alwaysN", "Always not taken", colors[1]],
        ["one", "1-bit", colors[2]],
        ["two", "2-bit counter", colors[3]]

    ];


    // -------------------------------------------------
    // Generate Graph Lines
    // -------------------------------------------------

    const paths = alg.map(([key, name, color]) => {

        let miss = 0;

        const points = [
            [pad, h - pad]
        ];


        history.forEach((r, i) => {

            const ok =

                key === "alwaysT"
                    ? r.actual === "T"

                    : key === "alwaysN"
                        ? r.actual === "N"

                        : key === "one"
                            ? r.correct1

                            : r.correct2;


            // Count cumulative mispredictions.
            if (!ok) {
                miss++;
            }


            points.push([

                pad + (i + 1) * (w - 2 * pad) / n,

                h - pad -
                miss * (h - 2 * pad) /
                Math.max(1, n)

            ]);

        });


        // Convert graph points into SVG path.
        return `

            <path
                d="${points.map((pt, i) =>
                    (i ? "L" : "M") +
                    pt[0].toFixed(1) + " " +
                    pt[1].toFixed(1)
                ).join(" ")}"

                fill="none"
                stroke="${color}"
                stroke-width="2.5"
            />

        `;

    }).join("");


    // -------------------------------------------------
    // Render Graph
    // -------------------------------------------------

    $("mispChart").innerHTML = `

        <svg viewBox="0 0 ${w} ${h}">

            <line
                x1="${pad}"
                y1="${h - pad}"
                x2="${w - pad}"
                y2="${h - pad}"
                stroke="#42506a"
            />

            <line
                x1="${pad}"
                y1="${pad}"
                x2="${pad}"
                y2="${h - pad}"
                stroke="#42506a"
            />

            <text
                x="7"
                y="${pad + 4}"
                fill="#9aabc7"
                font-size="12"
            >
                ${outcomes.length}
            </text>

            <text
                x="7"
                y="${h - pad}"
                fill="#9aabc7"
                font-size="12"
            >
                0
            </text>

            ${paths}

        </svg>

    `;


    // -------------------------------------------------
    // Render Graph Legend
    // -------------------------------------------------

    $("mispLegend").innerHTML = alg.map(
        ([key, label, color]) => `

            <span>

                <i style="background:${color}"></i>

                ${label}: ${results[key].w}

            </span>

        `
    ).join("");

}


// =====================================================
// 15. CONNECT MAIN RENDER WITH VISUAL RENDERING
// =====================================================

// Render both the main interface and additional visualizations.
const originalRender = render;

render = function () {

    originalRender();

    renderExtraVisuals();

};


// =====================================================
// 16. EVENT LISTENERS
// =====================================================

// Execute one branch.
$("step").onclick = next;


// Execute all remaining branches.
$("run").onclick = runAll;


// Reset the simulation.
$("reset").onclick = () => reset();


// Load preset pattern.
$("preset").onchange = loadPattern;


// Reset simulation when custom sequence changes.
$("pattern").oninput = () => {

    $("preset").value = "custom";

    reset();

};


// Update calculations when penalty changes.
$("penalty").oninput = render;


// Update calculations when branch frequency changes.
$("branchRate").oninput = render;


// =====================================================
// 17. INITIALIZE SIMULATOR
// =====================================================

loadPattern();
