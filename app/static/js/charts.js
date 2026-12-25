/**
 * Capstone Project Progress Monitoring & Evaluation System
 * Global Chart.js Configuration & Reusable Chart Builders
 * Design Standard: Linear • Stripe • Vercel • Apple Synthesis
 * Features: Strictly Horizontal X-Axis Labels (0° Rotation), Auto-Wrapping, Glassmorphic Tooltips
 */

// Helper to check dark mode state
function isDarkModeActive() {
    return document.documentElement.classList.contains('dark');
}

// Dynamic theme palette for Chart.js
function getChartThemeColors() {
    const dark = isDarkModeActive();
    return {
        isDark: dark,
        textColor: dark ? '#94a3b8' : '#475569',
        titleColor: dark ? '#f8fafc' : '#0f172a',
        gridColor: dark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.06)',
        borderColor: dark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(226, 232, 240, 0.8)',
        tooltipBg: dark ? 'rgba(14, 16, 21, 0.94)' : 'rgba(15, 23, 42, 0.94)',
        indigo: '#6366f1',
        emerald: '#10b981',
        purple: '#a855f7',
        amber: '#f59e0b',
        rose: '#f43f5e',
        cyan: '#06b6d4',
        slateLight: dark ? '#1e293b' : '#f1f5f9'
    };
}

/**
 * Utility: Extract concise display name for project bar charts so long academic titles never overlap
 */
function extractShortProjectLabel(label) {
    if (!label) return '';
    if (Array.isArray(label)) return label;
    const parenMatch = label.match(/\(([^)]+)\)\s*$/);
    if (parenMatch && parenMatch[1].trim().length <= 18) {
        return wrapLabel(parenMatch[1].trim(), 13);
    }
    const base = label.split(':')[0].trim();
    return wrapLabel(base, 13);
}

/**
 * Utility: Split long label strings into multi-line arrays to prevent slanting or overlap
 * When maxRotation: 0 is set, Chart.js neatly stacks array items vertically.
 */
function wrapLabel(label, maxChars = 14) {
    if (!label) return '';
    if (Array.isArray(label)) return label;

    const wrapWords = (text) => {
        if (!text) return [];
        if (text.length <= maxChars) return [text];
        const words = text.split(/\s+/);
        const out = [];
        let line = '';
        words.forEach(w => {
            if ((line + ' ' + w).trim().length <= maxChars) {
                line = (line + ' ' + w).trim();
            } else {
                if (line) out.push(line);
                line = w;
            }
        });
        if (line) out.push(line);
        return out;
    };

    if (label.includes('(') && label.includes(')')) {
        const idx = label.indexOf('(');
        const head = label.slice(0, idx).trim();
        const tail = label.slice(idx).trim();
        const lines = [...wrapWords(head), ...wrapWords(tail)];
        return lines.length > 1 ? lines : (lines[0] || label);
    }
    if (label.includes(':')) {
        const idx = label.indexOf(':');
        const head = label.slice(0, idx).trim();
        const tail = label.slice(idx + 1).trim();
        const lines = [...wrapWords(head), ...wrapWords(tail)];
        return lines.length > 1 ? lines : (lines[0] || label);
    }

    const lines = wrapWords(label);
    return lines.length > 1 ? lines : (lines[0] || label);
}

// Global Chart.js Defaults
if (typeof Chart !== 'undefined') {
    Chart.defaults.font.family = "'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif";
    Chart.defaults.font.size = 11;
    Chart.defaults.font.weight = '500';
    Chart.defaults.responsive = true;
    Chart.defaults.maintainAspectRatio = false;
    Chart.defaults.color = '#64748b';

    // Global layout & element curves
    Chart.defaults.layout = Chart.defaults.layout || {};
    Chart.defaults.layout.padding = { top: 20, right: 6, bottom: 2, left: 4 };
    Chart.defaults.elements.bar.borderRadius = 8;
    Chart.defaults.elements.bar.borderSkipped = false;
    Chart.defaults.elements.line.tension = 0.35;
    Chart.defaults.elements.point.radius = 4;
    Chart.defaults.elements.point.hoverRadius = 6;

    // Strict horizontal x-axis orientation (no slanting)
    if (!Chart.defaults.scales) Chart.defaults.scales = {};
    if (!Chart.defaults.scales.x) Chart.defaults.scales.x = {};
    if (!Chart.defaults.scales.x.ticks) Chart.defaults.scales.x.ticks = {};
    Chart.defaults.scales.x.ticks.maxRotation = 0;
    Chart.defaults.scales.x.ticks.minRotation = 0;
    Chart.defaults.scales.x.ticks.autoSkip = false;

    // Glassmorphic modern tooltip defaults
    if (!Chart.defaults.plugins) Chart.defaults.plugins = {};
    if (!Chart.defaults.plugins.tooltip) Chart.defaults.plugins.tooltip = {};
    Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(14, 16, 21, 0.92)';
    Chart.defaults.plugins.tooltip.titleFont = { family: "'Plus Jakarta Sans', sans-serif", size: 12, weight: '700' };
    Chart.defaults.plugins.tooltip.bodyFont = { family: "'Plus Jakarta Sans', sans-serif", size: 11, weight: '500' };
    Chart.defaults.plugins.tooltip.padding = 10;
    Chart.defaults.plugins.tooltip.cornerRadius = 10;
    Chart.defaults.plugins.tooltip.borderColor = 'rgba(255, 255, 255, 0.12)';
    Chart.defaults.plugins.tooltip.borderWidth = 1;
    Chart.defaults.plugins.tooltip.boxPadding = 4;
    Chart.defaults.plugins.tooltip.usePointStyle = true;
    Chart.defaults.plugins.tooltip.callbacks = {
        title: function(items) {
            if (!items || !items.length) return '';
            const raw = items[0].label;
            return Array.isArray(raw) ? raw.join(' ') : raw;
        }
    };

    // Custom zero-dependency Data Labels & Donut Center KPI Plugin
    const pmsDataLabelsPlugin = {
        id: 'pmsDataLabels',
        afterDatasetsDraw(chart) {
            const cfg = chart.options?.plugins?.pmsLabels;
            if (cfg === false) return;

            const opts = (typeof cfg === 'object' && cfg !== null) ? cfg : {};
            const { ctx, data } = chart;
            const type = chart.config.type;
            const colors = getChartThemeColors();
            const isStacked = Boolean(chart.options?.scales?.x?.stacked || chart.options?.scales?.y?.stacked);

            ctx.save();

            if (type === 'bar') {
                const yScale = chart.scales?.y;
                const autoPercent = Boolean(
                    opts.suffix === '%' ||
                    (data.datasets || []).some(ds => (ds.label || '').includes('%')) ||
                    (yScale?.options?.max === 100)
                );
                const suffix = opts.suffix !== undefined ? opts.suffix : (autoPercent ? '%' : '');

                data.datasets.forEach((dataset, dsIndex) => {
                    const meta = chart.getDatasetMeta(dsIndex);
                    if (!meta || meta.hidden) return;

                    meta.data.forEach((bar, i) => {
                        const rawVal = dataset.data[i];
                        if (rawVal === null || rawVal === undefined) return;
                        const num = Number(rawVal);
                        if (Number.isNaN(num)) return;

                        const labelStr = (Number.isInteger(num) ? num : num.toFixed(1)) + suffix;
                        ctx.font = "700 10.5px 'Plus Jakarta Sans', 'Inter', sans-serif";
                        ctx.textAlign = 'center';

                        if (isStacked) {
                            if (num === 0) return;
                            const segH = Math.abs(bar.base - bar.y);
                            if (segH < 16) return;
                            const midY = (bar.base + bar.y) / 2;
                            ctx.textBaseline = 'middle';
                            const isMutedBg = String(dataset.backgroundColor || '').includes('334155') ||
                                String(dataset.backgroundColor || '').includes('e2e8f0') ||
                                String(dataset.backgroundColor || '').includes('cbd5e1');
                            ctx.fillStyle = isMutedBg ? (colors.isDark ? '#e2e8f0' : '#1e293b') : '#ffffff';
                            ctx.fillText(labelStr, bar.x, midY);
                        } else {
                            ctx.textBaseline = 'bottom';
                            ctx.fillStyle = colors.titleColor;
                            const drawY = Math.max(bar.y - 4, 13);
                            ctx.fillText(labelStr, bar.x, drawY);
                        }
                    });
                });
            } else if (type === 'line') {
                data.datasets.forEach((dataset, dsIndex) => {
                    if (dataset.borderDash && dataset.borderDash.length && opts.showDashed !== true) return;
                    const meta = chart.getDatasetMeta(dsIndex);
                    if (!meta || meta.hidden) return;
                    meta.data.forEach((pt, i) => {
                        const rawVal = dataset.data[i];
                        if (rawVal === null || rawVal === undefined) return;
                        ctx.font = "700 10.5px 'Plus Jakarta Sans', 'Inter', sans-serif";
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'bottom';
                        ctx.fillStyle = colors.titleColor;
                        ctx.fillText(String(rawVal) + (opts.suffix || ''), pt.x, Math.max(pt.y - 7, 12));
                    });
                });
            } else if (type === 'doughnut' || type === 'pie') {
                const meta = chart.getDatasetMeta(0);
                if (meta && !meta.hidden && meta.data.length) {
                    const dsData = data.datasets[0]?.data || [];
                    const skipSet = new Set(opts.skipSliceLabelFor || []);
                    const total = dsData.reduce((acc, v) => acc + (Number(v) || 0), 0);

                    if (!opts.hideSliceLabels) {
                        meta.data.forEach((arc, i) => {
                            const lbl = String((data.labels && data.labels[i]) || '');
                            if (skipSet.has(lbl)) return;
                            const val = Number(dsData[i]) || 0;
                            if (val <= 0) return;
                            const span = arc.endAngle - arc.startAngle;
                            const ringWidth = arc.outerRadius - arc.innerRadius;
                            if (span < 0.36 || ringWidth < 20) return;
                            const midAngle = (arc.startAngle + arc.endAngle) / 2;
                            const r = (arc.innerRadius + arc.outerRadius) / 2;
                            const x = arc.x + Math.cos(midAngle) * r;
                            const y = arc.y + Math.sin(midAngle) * r;

                            ctx.font = "800 11px 'Plus Jakarta Sans', 'Inter', sans-serif";
                            ctx.textAlign = 'center';
                            ctx.textBaseline = 'middle';
                            ctx.fillStyle = '#ffffff';
                            const txt = opts.showPercentOnSlices && total > 0
                                ? `${Math.round((val / total) * 100)}%`
                                : (Number.isInteger(val) ? String(val) : val.toFixed(1)) + (opts.suffix || '');
                            ctx.fillText(txt, x, y);
                        });
                    }

                    // Center KPI inside hollow doughnut hole
                    if (type === 'doughnut' && meta.data[0].innerRadius >= 28) {
                        const cx = meta.data[0].x;
                        const cy = meta.data[0].y;
                        const cTitle = opts.centerTitle !== undefined
                            ? opts.centerTitle
                            : (Number.isInteger(total) ? String(total) : total.toFixed(1)) + (opts.suffix || '');
                        const cSub = opts.centerSubtitle !== undefined ? opts.centerSubtitle : 'Total';

                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.font = "900 19px 'Plus Jakarta Sans', 'Inter', sans-serif";
                        ctx.fillStyle = colors.titleColor;
                        ctx.fillText(cTitle, cx, cSub ? cy - 7 : cy);

                        if (cSub) {
                            ctx.font = "700 9.5px 'Plus Jakarta Sans', 'Inter', sans-serif";
                            ctx.fillStyle = colors.textColor;
                            ctx.fillText(cSub.toUpperCase(), cx, cy + 12);
                        }
                    }
                }
            }

            ctx.restore();
        }
    };

    Chart.register(pmsDataLabelsPlugin);
}

/**
 * Re-apply Light / Dark theme colors on all active Chart.js instances immediately
 */
function refreshAllChartsTheme() {
    if (typeof Chart === 'undefined' || !Chart.instances) return;
    const colors = getChartThemeColors();
    Object.values(Chart.instances).forEach(chart => {
        if (!chart) return;
        const scales = chart.options?.scales || {};
        ['x', 'y'].forEach(axis => {
            if (scales[axis]) {
                if (scales[axis].ticks) scales[axis].ticks.color = colors.textColor;
                if (scales[axis].grid) scales[axis].grid.color = colors.gridColor;
                if (scales[axis].title) scales[axis].title.color = colors.textColor;
            }
        });
        if (chart.options?.plugins?.legend?.labels) {
            chart.options.plugins.legend.labels.color = colors.textColor;
        }
        (chart.data?.datasets || []).forEach(ds => {
            if (ds.label === 'In Review / Pending') {
                ds.backgroundColor = colors.isDark ? '#334155' : '#e2e8f0';
            }
            if (Array.isArray(ds.backgroundColor) && chart.data?.labels?.[1] === 'Remaining') {
                ds.backgroundColor[1] = colors.isDark ? '#334155' : '#f1f5f9';
            }
        });
        chart.update('none');
    });
}

/**
 * Initialize milestone progress doughnut chart
 */
function initProgressChart(canvasId, data) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const colors = getChartThemeColors();
    
    return new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: ['Completed', 'In Review', 'Revision Req', 'Pending'],
            datasets: [{
                data: [data.completed || 0, data.in_review || 0, data.revision || 0, data.pending || 0],
                backgroundColor: [colors.emerald, colors.amber, colors.rose, colors.slateLight],
                borderWidth: 0,
                borderRadius: 4,
                hoverOffset: 6
            }]
        },
        options: {
            cutout: '74%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 16,
                        color: colors.textColor,
                        font: { size: 11, weight: '600' }
                    }
                }
            }
        }
    });
}

/**
 * Initialize milestone burndown line chart  
 */
function initBurndownChart(canvasId, data) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const colors = getChartThemeColors();
    
    return new Chart(canvas.getContext('2d'), {
        type: 'line',
        data: {
            labels: (data.labels || []).map(l => wrapLabel(l)),
            datasets: [
                {
                    label: 'Ideal Target',
                    data: data.ideal || [],
                    borderColor: colors.isDark ? '#64748b' : '#94a3b8',
                    borderDash: [5, 5],
                    fill: false,
                    tension: 0,
                    pointRadius: 0
                },
                {
                    label: 'Actual Burndown',
                    data: data.actual || [],
                    borderColor: colors.indigo,
                    backgroundColor: colors.isDark ? 'rgba(99, 102, 241, 0.15)' : 'rgba(99, 102, 241, 0.08)',
                    fill: true,
                    tension: 0.35,
                    pointBackgroundColor: colors.indigo,
                    pointBorderColor: '#ffffff',
                    pointBorderWidth: 2,
                    pointRadius: 4
                }
            ]
        },
        options: {
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: colors.textColor },
                    grid: { color: colors.gridColor },
                    title: { display: true, text: 'Milestones Remaining', color: colors.textColor }
                },
                x: {
                    ticks: { 
                        color: colors.textColor,
                        maxRotation: 0,
                        minRotation: 0,
                        autoSkip: false
                    },
                    grid: { color: colors.gridColor }
                }
            },
            plugins: {
                legend: {
                    labels: {
                        color: colors.textColor,
                        usePointStyle: true,
                        font: { size: 11, weight: '600' }
                    }
                }
            }
        }
    });
}

/**
 * Initialize department distribution doughnut chart
 */
function initDepartmentChart(canvasId, data) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const colors = getChartThemeColors();
    
    return new Chart(canvas.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: data.labels,
            datasets: [{
                data: data.data,
                backgroundColor: [colors.indigo, colors.purple, colors.emerald, colors.amber, colors.cyan],
                borderWidth: 0,
                hoverOffset: 6
            }]
        },
        options: {
            cutout: '72%',
            plugins: {
                legend: { 
                    position: 'bottom',
                    labels: {
                        padding: 16,
                        color: colors.textColor,
                        usePointStyle: true,
                        font: { size: 10, weight: '600' }
                    }
                }
            }
        }
    });
}

// Global hook for page-specific initialization
window.ChartsHelper = {
    wrapLabel,
    extractShortProjectLabel,
    refreshAllChartsTheme,
    getChartThemeColors,
    initProgressChart,
    initBurndownChart,
    initDepartmentChart
};
