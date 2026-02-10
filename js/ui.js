/**
 * Generator Fuel System Sizing — UI Controller
 * Franc Engineering
 *
 * Handles input binding, results display, collapsible cards,
 * and interaction logic.
 */
'use strict';

(function () {

    // ── State ──────────────────────────────────────────────────
    var lastResults = null;

    // ── DOM References ─────────────────────────────────────────
    var dom = {
        // Inputs
        facilityType: document.getElementById('facility-type'),
        genCapacity: document.getElementById('gen-capacity'),
        genCount: document.getElementById('gen-count'),
        loadFactor: document.getElementById('load-factor'),
        loadFactorDisplay: document.getElementById('load-factor-display'),
        runtimeMode: document.getElementById('runtime-mode'),
        runtimePreset: document.getElementById('runtime-preset'),
        runtimeCustom: document.getElementById('runtime-custom'),
        presetRuntimeGroup: document.getElementById('preset-runtime-group'),
        customRuntimeGroup: document.getElementById('custom-runtime-group'),
        safetyFactor: document.getElementById('safety-factor'),
        safetyFactorDisplay: document.getElementById('safety-factor-display'),
        includeDayTank: document.getElementById('include-day-tank'),
        dayTankRuntime: document.getElementById('day-tank-runtime'),
        dayTankOptions: document.getElementById('day-tank-options'),

        // Actions
        calculateBtn: document.getElementById('calculate-btn'),

        // Results
        resultsPlaceholder: document.getElementById('results-placeholder'),
        resultsContent: document.getElementById('results-content'),
        errorCard: document.getElementById('error-card'),
        errorMessage: document.getElementById('error-message'),

        // Result values
        resTotalCapacity: document.getElementById('res-total-capacity'),
        resConfiguration: document.getElementById('res-configuration'),
        resLoadFactor: document.getElementById('res-load-factor'),
        resRuntime: document.getElementById('res-runtime'),
        resConsumptionRate: document.getElementById('res-consumption-rate'),
        resTotalFuel: document.getElementById('res-total-fuel'),
        resMainTankCapacity: document.getElementById('res-main-tank-capacity'),
        resSuggestedTank: document.getElementById('res-suggested-tank'),
        resTankType: document.getElementById('res-tank-type'),

        // Day tank results
        dayTankResults: document.getElementById('day-tank-results'),
        dayTankHr: document.getElementById('day-tank-hr'),
        resDayTankEach: document.getElementById('res-day-tank-each'),
        resDayTankTotal: document.getElementById('res-day-tank-total'),
        resDayTankRuntime: document.getElementById('res-day-tank-runtime'),

        // Transfer results
        transferResults: document.getElementById('transfer-results'),
        transferHr: document.getElementById('transfer-hr'),
        resTransferPump: document.getElementById('res-transfer-pump'),
        resTransferLine: document.getElementById('res-transfer-line'),

        // Fill / Vent / Supply
        resFillLine: document.getElementById('res-fill-line'),
        resFillTime: document.getElementById('res-fill-time'),
        resVentNormal: document.getElementById('res-vent-normal'),
        resVentEmergency: document.getElementById('res-vent-emergency'),
        resSupplyLine: document.getElementById('res-supply-line'),
        resSupplyFlow: document.getElementById('res-supply-flow'),

        // PDF
        pdfCard: document.getElementById('pdf-card'),
        pdfEmail: document.getElementById('pdf-email'),
        pdfBtn: document.getElementById('pdf-btn')
    };

    // ── Utility ────────────────────────────────────────────────

    function formatNumber(n) {
        if (n === undefined || n === null) return '—';
        return n.toLocaleString('en-US');
    }

    function show(el) {
        if (el) el.classList.remove('hidden');
    }

    function hide(el) {
        if (el) el.classList.add('hidden');
    }

    // ── Collapsible Cards ──────────────────────────────────────
    function initCollapsibleCards() {
        var headers = document.querySelectorAll('[data-collapse]');
        headers.forEach(function (header) {
            header.addEventListener('click', function () {
                var card = header.closest('.card');
                card.classList.toggle('collapsed');
            });
        });
    }

    // ── Slider Sync ────────────────────────────────────────────
    function initSliders() {
        // Load factor slider
        dom.loadFactor.addEventListener('input', function () {
            dom.loadFactorDisplay.textContent = this.value + '%';
        });

        // Safety factor slider
        dom.safetyFactor.addEventListener('input', function () {
            dom.safetyFactorDisplay.textContent = parseFloat(this.value).toFixed(2);
        });
    }

    // ── Runtime Mode Toggle ────────────────────────────────────
    function initRuntimeToggle() {
        dom.runtimeMode.addEventListener('change', function () {
            if (this.value === 'preset') {
                show(dom.presetRuntimeGroup);
                hide(dom.customRuntimeGroup);
            } else {
                hide(dom.presetRuntimeGroup);
                show(dom.customRuntimeGroup);
            }
        });
    }

    // ── Facility Type → Runtime Preset Sync ────────────────────
    function initFacilitySync() {
        var facilityToRuntime = {
            'data-center-iii': '72',
            'data-center-iv': '96',
            'healthcare': '96',
            'critical-ops': '48',
            'standard': '24'
        };

        dom.facilityType.addEventListener('change', function () {
            var runtime = facilityToRuntime[this.value];
            if (runtime) {
                dom.runtimeMode.value = 'preset';
                show(dom.presetRuntimeGroup);
                hide(dom.customRuntimeGroup);
                // Select matching option
                var options = dom.runtimePreset.options;
                for (var i = 0; i < options.length; i++) {
                    if (options[i].value === runtime) {
                        dom.runtimePreset.selectedIndex = i;
                        break;
                    }
                }
            }
        });
    }

    // ── Day Tank Toggle ────────────────────────────────────────
    function initDayTankToggle() {
        dom.includeDayTank.addEventListener('change', function () {
            if (this.checked) {
                show(dom.dayTankOptions);
            } else {
                hide(dom.dayTankOptions);
            }
        });
    }

    // ── Gather Inputs ──────────────────────────────────────────
    function getInputs() {
        var runtimeHours;
        if (dom.runtimeMode.value === 'preset') {
            runtimeHours = parseFloat(dom.runtimePreset.value);
        } else {
            runtimeHours = parseFloat(dom.runtimeCustom.value);
        }

        return {
            generatorKW: parseFloat(dom.genCapacity.value),
            generatorCount: parseInt(dom.genCount.value, 10),
            loadFactor: parseInt(dom.loadFactor.value, 10),
            runtimeHours: runtimeHours,
            safetyFactor: parseFloat(dom.safetyFactor.value),
            includeDayTank: dom.includeDayTank.checked,
            dayTankHours: parseFloat(dom.dayTankRuntime.value) || 2
        };
    }

    // ── Display Results ────────────────────────────────────────
    function displayResults(r) {
        // Generator summary
        dom.resTotalCapacity.textContent = formatNumber(r.totalKW) + ' kW';
        dom.resConfiguration.textContent = formatNumber(r.generatorKW) + ' kW \u00d7 ' + r.generatorCount + ' units';
        dom.resLoadFactor.textContent = r.loadFactor + '%';
        dom.resRuntime.textContent = r.runtimeHours + ' hours (' + Math.round(r.runtimeHours / 24 * 10) / 10 + ' days)';

        // Consumption
        dom.resConsumptionRate.textContent = formatNumber(r.consumptionRate) + ' gal/hr at ' + r.loadFactor + '% load';
        dom.resTotalFuel.textContent = formatNumber(r.totalFuelRequired) + ' gallons';

        // Main storage
        dom.resMainTankCapacity.textContent = formatNumber(r.rawMainTankGallons) + ' gal (with ' + Math.round((r.safetyFactor - 1) * 100) + '% margin)';
        dom.resSuggestedTank.textContent = formatNumber(r.suggestedMainTankGallons) + ' gallons';
        dom.resTankType.textContent = r.tankType;

        // Day tank
        if (r.includeDayTank && r.dayTank) {
            show(dom.dayTankResults);
            show(dom.dayTankHr);
            dom.resDayTankEach.textContent = formatNumber(r.dayTank.capacityEach) + ' gal/generator';
            dom.resDayTankTotal.textContent = formatNumber(r.dayTank.capacityTotal) + ' gallons';
            dom.resDayTankRuntime.textContent = r.dayTank.runtimeHours + ' hours at ' + r.loadFactor + '% load';

            // Transfer system
            show(dom.transferResults);
            show(dom.transferHr);
            dom.resTransferPump.textContent = r.transfer.pumpGPM + ' GPM (2\u00d7 consumption)';
            dom.resTransferLine.textContent = r.transfer.lineSizeFormatted;
        } else {
            hide(dom.dayTankResults);
            hide(dom.dayTankHr);
            hide(dom.transferResults);
            hide(dom.transferHr);
        }

        // Fill system
        dom.resFillLine.textContent = r.fillLineSizeFormatted + ' (for ' + r.fillFlowGPM + ' GPM delivery)';
        dom.resFillTime.textContent = '~' + r.fillTimeMinutes + ' minutes';

        // Venting
        dom.resVentNormal.textContent = r.ventNormalFormatted;
        dom.resVentEmergency.textContent = 'Per NFPA 30 Table 23.5.2.7';

        // Supply lines
        dom.resSupplyLine.textContent = r.supplyLineSizeFormatted + ' supply + ' + r.supplyLineSizeFormatted + ' return';
        dom.resSupplyFlow.textContent = r.supplyFlowGPM + ' GPM per generator';

        // Show results, hide placeholder
        hide(dom.resultsPlaceholder);
        hide(dom.errorCard);
        show(dom.resultsContent);
        show(dom.pdfCard);

        // Scroll to results on mobile
        if (window.innerWidth <= 900) {
            var resultsCard = document.querySelector('.results-card');
            if (resultsCard) {
                resultsCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
    }

    // ── Display Error ──────────────────────────────────────────
    function displayError(message) {
        dom.errorMessage.textContent = message;
        show(dom.errorCard);
        hide(dom.resultsContent);
        hide(dom.resultsPlaceholder);
    }

    // ── Calculate Handler ──────────────────────────────────────
    function handleCalculate() {
        try {
            var inputs = getInputs();
            var results = FuelCalculator.calculate(inputs);
            lastResults = results;
            displayResults(results);
        } catch (err) {
            displayError(err.message);
        }
    }

    // ── PDF Export Handler ────────────────────────────────────
    function handlePDFExport() {
        if (!lastResults) return;

        var facilitySelect = dom.facilityType;
        var facilityText = facilitySelect.selectedIndex > 0
            ? facilitySelect.options[facilitySelect.selectedIndex].text
            : '';

        var projectInfo = {
            name: document.getElementById('project-name').value,
            facilityType: facilityText,
            location: document.getElementById('location').value
        };

        var email = dom.pdfEmail.value.trim();
        PDFExport.generatePDF(lastResults, projectInfo, email);
    }

    // ── Enter Key Handler ──────────────────────────────────────
    function initEnterKey() {
        var inputs = document.querySelectorAll('input[type="number"], input[type="text"]');
        inputs.forEach(function (input) {
            input.addEventListener('keydown', function (e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handleCalculate();
                }
            });
        });
    }

    // ── Initialize ─────────────────────────────────────────────
    function init() {
        initCollapsibleCards();
        initSliders();
        initRuntimeToggle();
        initFacilitySync();
        initDayTankToggle();
        initEnterKey();

        dom.calculateBtn.addEventListener('click', handleCalculate);
        dom.pdfBtn.addEventListener('click', handlePDFExport);
    }

    // Run on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

})();
