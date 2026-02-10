/**
 * Generator Fuel System Sizing — Core Calculation Engine
 * Franc Engineering
 *
 * All calculations follow NFPA 110, NFPA 30, NFPA 37 guidelines
 * and industry standard rules of thumb for diesel generators.
 */
'use strict';

var FuelCalculator = (function () {

    // ── Constants ──────────────────────────────────────────────
    // Diesel #2 fuel properties
    var DIESEL_DENSITY_LB_GAL = 7.1;       // lb/gal for #2 diesel
    var SFC_LB_PER_KWH = 0.37;             // Specific fuel consumption (mid-range)

    // Consumption multipliers by load factor (fraction of full-load consumption)
    var LOAD_MULTIPLIERS = {
        100: 1.00,
        75:  0.71,
        50:  0.50,
        25:  0.32
    };

    // Full-load rule of thumb: 7 gal/hr per 100 kW
    var FULL_LOAD_GAL_PER_HR_PER_100KW = 7.0;

    // Standard tank sizes (gallons) for rounding up
    var STANDARD_TANK_SIZES = [
        300, 500, 550, 1000, 1500, 2000, 2500, 3000, 4000, 5000,
        6000, 8000, 10000, 12000, 15000, 20000, 25000, 30000,
        35000, 40000, 50000, 60000, 75000, 100000, 125000, 150000,
        200000, 250000
    ];

    // Standard day tank sizes (gallons)
    var STANDARD_DAY_TANK_SIZES = [
        50, 75, 100, 125, 150, 200, 250, 300, 400, 500,
        600, 750, 1000, 1250, 1500, 2000
    ];

    // ── Helper Functions ───────────────────────────────────────

    /**
     * Round up to the nearest standard tank size
     */
    function roundToStandardTank(gallons, standardSizes) {
        for (var i = 0; i < standardSizes.length; i++) {
            if (standardSizes[i] >= gallons) {
                return standardSizes[i];
            }
        }
        // If larger than all standard sizes, round up to nearest 10,000
        return Math.ceil(gallons / 10000) * 10000;
    }

    /**
     * Determine tank type based on volume
     */
    function getTankType(gallons) {
        if (gallons < 1000) {
            return 'UL 142 double-wall steel';
        } else if (gallons <= 10000) {
            return 'UL 142 double-wall or AST with containment';
        } else if (gallons <= 50000) {
            return 'API 650 field-erected or large UL 142';
        } else {
            return 'API 650 field-erected with containment';
        }
    }

    /**
     * Determine fill line size based on expected flow
     */
    function getFillLineSize(tankGallons) {
        // Target fill time: 30-60 min from a 9,000 gal truck
        // For large tanks, multiple truck loads; size line for truck pump capacity
        var estimatedFlowGPM;
        if (tankGallons <= 5000) {
            estimatedFlowGPM = 50;  // Smaller tank, moderate flow
        } else if (tankGallons <= 20000) {
            estimatedFlowGPM = 75;
        } else {
            estimatedFlowGPM = 100;
        }

        var pipeSize;
        if (estimatedFlowGPM <= 50) {
            pipeSize = 2;
        } else if (estimatedFlowGPM <= 100) {
            pipeSize = 3;
        } else {
            pipeSize = 4;
        }

        return {
            flowGPM: estimatedFlowGPM,
            pipeSizeInches: pipeSize
        };
    }

    /**
     * Calculate fill time for a 9,000-gal truck delivery
     */
    function getFillTime(flowGPM) {
        var truckCapacity = 9000; // gallons
        var minutes = truckCapacity / flowGPM;
        return Math.round(minutes);
    }

    /**
     * Determine normal vent size based on tank capacity
     */
    function getVentSize(tankGallons) {
        if (tankGallons < 1000) {
            return 2;
        } else if (tankGallons <= 5000) {
            return 2;   // 2"–3" range, use 2" minimum
        } else if (tankGallons <= 10000) {
            return 3;
        } else {
            return 4;   // For >10,000 gal, calculate per API 2000; 4" rule of thumb
        }
    }

    /**
     * Determine supply line size based on per-generator flow
     */
    function getSupplyLineSize(flowGPM) {
        if (flowGPM <= 1) {
            return 0.5; // 1/2"
        } else if (flowGPM <= 3) {
            return 0.75; // 3/4"
        } else {
            return 1.0; // 1"
        }
    }

    /**
     * Determine transfer line size based on pump flow
     */
    function getTransferLineSize(pumpGPM) {
        if (pumpGPM <= 10) {
            return 1.5;
        } else if (pumpGPM <= 25) {
            return 2;
        } else if (pumpGPM <= 50) {
            return 2.5;
        } else {
            return 3;
        }
    }

    /**
     * Format pipe size for display (handles fractions)
     */
    function formatPipeSize(inches) {
        if (inches === 0.5) return '1/2"';
        if (inches === 0.75) return '3/4"';
        if (inches === 1.5) return '1-1/2"';
        if (inches === 2.5) return '2-1/2"';
        return inches + '"';
    }

    // ── Main Calculation ───────────────────────────────────────

    /**
     * Run all fuel system sizing calculations
     *
     * @param {Object} inputs
     * @param {number} inputs.generatorKW - kW per generator
     * @param {number} inputs.generatorCount - number of generators
     * @param {number} inputs.loadFactor - load factor percentage (25, 50, 75, 100)
     * @param {number} inputs.runtimeHours - required runtime in hours
     * @param {number} inputs.safetyFactor - safety margin multiplier (1.0 – 1.25)
     * @param {boolean} inputs.includeDayTank - whether to include day tank
     * @param {number} inputs.dayTankHours - day tank runtime in hours
     * @returns {Object} Complete sizing results
     */
    function calculate(inputs) {
        var kw = inputs.generatorKW;
        var count = inputs.generatorCount;
        var loadPct = inputs.loadFactor;
        var runtime = inputs.runtimeHours;
        var sf = inputs.safetyFactor;
        var includeDayTank = inputs.includeDayTank;
        var dayTankHours = inputs.dayTankHours || 2;

        // ── Validation ──
        if (!kw || kw <= 0) throw new Error('Generator capacity must be greater than 0.');
        if (!count || count <= 0) throw new Error('Number of generators must be at least 1.');
        if (!runtime || runtime <= 0) throw new Error('Runtime must be greater than 0 hours.');

        // ── Total capacity ──
        var totalKW = kw * count;

        // ── Fuel consumption ──
        var loadMultiplier = LOAD_MULTIPLIERS[loadPct];
        if (loadMultiplier === undefined) {
            // Interpolate if not an exact match
            loadMultiplier = loadPct / 100;
        }

        // Full-load consumption using rule of thumb: 7 gal/hr per 100 kW
        var fullLoadConsumption = totalKW * FULL_LOAD_GAL_PER_HR_PER_100KW / 100;
        var consumptionRate = fullLoadConsumption * loadMultiplier; // gal/hr

        // Per-generator consumption
        var perGenConsumption = consumptionRate / count;

        // ── Main tank ──
        var rawMainTank = consumptionRate * runtime * sf;
        var suggestedMainTank = roundToStandardTank(rawMainTank, STANDARD_TANK_SIZES);
        var tankType = getTankType(suggestedMainTank);

        // ── Day tank ──
        var dayTankResults = null;
        var transferResults = null;
        if (includeDayTank) {
            var rawDayTankEach = perGenConsumption * dayTankHours;
            var dayTankEach = roundToStandardTank(rawDayTankEach, STANDARD_DAY_TANK_SIZES);
            var dayTankTotal = dayTankEach * count;

            // Transfer pump: 2x consumption rate to allow refill while running
            var transferPumpGPM = Math.max(5, Math.round((2 * consumptionRate / 60) * 10) / 10);
            // Round up to practical size
            if (transferPumpGPM < 5) transferPumpGPM = 5;
            else if (transferPumpGPM < 10) transferPumpGPM = 10;
            else transferPumpGPM = Math.ceil(transferPumpGPM / 5) * 5; // round to nearest 5

            var transferLineSizeInches = getTransferLineSize(transferPumpGPM);

            dayTankResults = {
                capacityEach: dayTankEach,
                capacityTotal: dayTankTotal,
                runtimeHours: dayTankHours
            };

            transferResults = {
                pumpGPM: transferPumpGPM,
                lineSizeInches: transferLineSizeInches,
                lineSizeFormatted: formatPipeSize(transferLineSizeInches)
            };
        }

        // ── Fill system ──
        var fillInfo = getFillLineSize(suggestedMainTank);
        var fillTime = getFillTime(fillInfo.flowGPM);

        // ── Venting ──
        var ventNormal = getVentSize(suggestedMainTank);

        // ── Supply lines (per generator) ──
        var supplyFlowGPM = Math.round((perGenConsumption / 60) * 100) / 100;
        var supplyLineSize = getSupplyLineSize(supplyFlowGPM);

        return {
            // Generator summary
            generatorKW: kw,
            generatorCount: count,
            totalKW: totalKW,
            loadFactor: loadPct,
            runtimeHours: runtime,
            safetyFactor: sf,

            // Consumption
            consumptionRate: Math.round(consumptionRate * 10) / 10,
            perGenConsumption: Math.round(perGenConsumption * 10) / 10,
            totalFuelRequired: Math.round(consumptionRate * runtime),

            // Main storage
            rawMainTankGallons: Math.round(rawMainTank),
            suggestedMainTankGallons: suggestedMainTank,
            tankType: tankType,

            // Day tank
            includeDayTank: includeDayTank,
            dayTank: dayTankResults,
            transfer: transferResults,

            // Fill system
            fillLineSizeInches: fillInfo.pipeSizeInches,
            fillLineSizeFormatted: formatPipeSize(fillInfo.pipeSizeInches),
            fillFlowGPM: fillInfo.flowGPM,
            fillTimeMinutes: fillTime,

            // Venting
            ventNormalInches: ventNormal,
            ventNormalFormatted: formatPipeSize(ventNormal),

            // Supply lines
            supplyFlowGPM: supplyFlowGPM,
            supplyLineSizeInches: supplyLineSize,
            supplyLineSizeFormatted: formatPipeSize(supplyLineSize)
        };
    }

    // ── Public API ─────────────────────────────────────────────
    return {
        calculate: calculate,
        LOAD_MULTIPLIERS: LOAD_MULTIPLIERS,
        formatPipeSize: formatPipeSize
    };

})();
