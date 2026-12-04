const chart = document.getElementById('{plot_id}');
const chartWrapper = document.createElement('div');
chartWrapper.style.cssText = 'position:relative;width:100%;';
chart.parentElement.insertBefore(chartWrapper, chart);
chartWrapper.append(chart);

const intervalForm = document.createElement('form');
intervalForm.style.cssText = 'position:absolute;z-index:20;visibility:hidden;display:flex;align-items:center;gap:4px;margin:0;font:12px sans-serif;white-space:nowrap;';

const intervalInput = document.createElement('input');
intervalInput.id = 'year-interval-input';
intervalInput.type = 'text';
intervalInput.dir = 'ltr';
intervalInput.inputMode = 'numeric';
intervalInput.placeholder = '1';
intervalInput.setAttribute('aria-label', 'Years to display');
intervalInput.style.cssText = 'width:26px;padding:3px;box-sizing:border-box;text-align:right;height:20px;line-height:20px;vertical-align:middle;';

const intervalUnit = document.createElement('span');
intervalUnit.textContent = 'years';

const intervalStatus = document.createElement('span');
intervalStatus.setAttribute('role', 'status');
intervalStatus.setAttribute('aria-live', 'polite');
intervalStatus.style.cssText = 'position:absolute;top:100%;left:0;color:#b00020;background:white;';

intervalForm.append(intervalInput, intervalUnit, intervalStatus);
chartWrapper.insertBefore(intervalForm, chart);

function positionIntervalForm() {
    const selector = chart.querySelector('.rangeselector');
    const bglayer = chart.querySelector('.bglayer');
    if (!selector || !bglayer) return;

    const bglayerBounds = bglayer.getBoundingClientRect();
    const wrapperBounds = chartWrapper.getBoundingClientRect();
    const selectorBounds = selector.getBoundingClientRect();
    
    intervalForm.style.left = `${bglayerBounds.right - wrapperBounds.left - intervalForm.offsetWidth - 8}px`;
    intervalForm.style.top = `${Math.max(
        0, selectorBounds.top - wrapperBounds.top +
    (selectorBounds.height - intervalForm.offsetHeight) / 2
    )}px`;
    intervalForm.style.visibility = 'visible';
}

function applyYearInterval() {
    const inputValue = intervalInput.value.trim() || intervalInput.placeholder;
    const years = Number(inputValue);
    if (!/^\d+$/.test(inputValue) ||
        !Number.isSafeInteger(years) || years < 1) {
        intervalInput.setAttribute('aria-invalid', 'true');
        intervalStatus.textContent = 'Enter a whole number above 0.';
        return;
    }

    const axisRange = chart._fullLayout.xaxis.range;
    const dataDates = chart._fullData[0].x.map(value => new Date(value));
    const earliest = dataDates.reduce((minimum, date) => date < minimum ? date : minimum);
    const latest = dataDates.reduce((maximum, date) => date > maximum ? date : maximum);
    const rangeEnd = axisRange && axisRange[1];
    const parsedEnd = rangeEnd ? new Date(rangeEnd) : latest;
    const end = Number.isFinite(parsedEnd.getTime()) ? parsedEnd : latest;
    const targetYear = end.getUTCFullYear() - years;
    const month = end.getUTCMonth();
    const day = end.getUTCDate();
    const start = new Date(end);
    start.setUTCDate(1);
    start.setUTCFullYear(targetYear);
    start.setUTCMonth(month);
    const monthEnd = new Date(end);
    monthEnd.setUTCDate(1);
    monthEnd.setUTCFullYear(targetYear);
    monthEnd.setUTCMonth(month + 1);
    monthEnd.setUTCDate(0);
    const lastDay = monthEnd.getUTCDate();
    start.setUTCDate(Math.min(day, lastDay));

    intervalInput.removeAttribute('aria-invalid');
    intervalStatus.textContent = '';
    Plotly.relayout(chart, {
        'xaxis.range': [
            !Number.isFinite(start.getTime()) || start < earliest
                ? earliest.toISOString() : start.toISOString(),
            end.toISOString(),
        ],
    });
}

intervalInput.addEventListener('change', applyYearInterval);
intervalForm.addEventListener('submit', event => {
    event.preventDefault();
    applyYearInterval();
});

let activeMarkers = new Set();
function clearMarkers() {
    for (const marker of activeMarkers) marker.style.fill = 'lightcoral';
    activeMarkers.clear();
}
chart.addEventListener('pointermove', event => {
    const trace = chart._fullData.find(item => item.name === 'Operations');
    const plot = chart.querySelector('.nsewdrag');
    if (!trace || trace.visible !== true || !plot) {
        clearMarkers();
        return;
    }
    const plotBounds = plot.getBoundingClientRect();
    if (event.clientX < plotBounds.left || event.clientX > plotBounds.right ||
        event.clientY < plotBounds.top || event.clientY > plotBounds.bottom) {
        clearMarkers();
        return;
    }
    const markers = chart.querySelectorAll('.scatterlayer .trace' + trace.uid + ' .point');
    const matching = new Set();
    for (const marker of markers) {
        const bounds = marker.getBoundingClientRect();
        const x = (bounds.left + bounds.right) / 2;
        if (x >= plotBounds.left && x <= plotBounds.right &&
            Math.abs(event.clientX - x) <= 4) {
            matching.add(marker);
        }
    }
    for (const marker of activeMarkers) {
        if (!matching.has(marker)) marker.style.fill = 'lightcoral';
    }
    for (const marker of matching) {
        if (!activeMarkers.has(marker)) {
            marker.style.fill = 'darkred';
        }
    }
    activeMarkers = matching;
});
chart.addEventListener('pointerleave', clearMarkers);
chart.on('plotly_afterplot', () => {
    clearMarkers();
    positionIntervalForm();
});
window.addEventListener('resize', positionIntervalForm);
positionIntervalForm();
