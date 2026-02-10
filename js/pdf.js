/**
 * Generator Fuel System Sizing — PDF Report Generation
 * Franc Engineering
 *
 * Uses html2pdf.js for client-side PDF generation.
 * Captures email before generating PDF for lead funnel.
 */
'use strict';

var PDFExport = (function () {

    /**
     * Format a number with commas
     */
    function fmt(n) {
        if (n === undefined || n === null) return '—';
        return n.toLocaleString('en-US');
    }

    /**
     * Generate the PDF HTML content
     */
    function buildReportHTML(results, projectInfo) {
        var projectName = projectInfo.name || 'Untitled Project';
        var facilityType = projectInfo.facilityType || '';
        var location = projectInfo.location || '';
        var dateStr = new Date().toLocaleDateString('en-US', {
            year: 'numeric', month: 'long', day: 'numeric'
        });

        var html = '';

        // Header
        html += '<div style="font-family: -apple-system, BlinkMacSystemFont, \'Segoe UI\', Roboto, sans-serif; color: #111827; max-width: 700px; margin: 0 auto; padding: 20px;">';

        // Logo / Title Bar
        html += '<div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">';
        html += '<div style="width: 40px; height: 40px; background: #0ea5e9; border-radius: 8px; display: flex; align-items: center; justify-content: center; color: white; font-weight: 700; font-size: 18px;">F</div>';
        html += '<div>';
        html += '<div style="font-size: 16px; font-weight: 600; color: #111827;">Franc Engineering</div>';
        html += '<div style="font-size: 11px; color: #6b7280;">Generator Fuel System Sizing Report</div>';
        html += '</div>';
        html += '</div>';

        html += '<hr style="border: none; border-top: 2px solid #0ea5e9; margin: 12px 0 16px;">';

        // Project Info
        html += '<div style="margin-bottom: 16px;">';
        html += '<div style="font-size: 13px; color: #6b7280; margin-bottom: 2px;">' + dateStr + '</div>';
        html += '<div style="font-size: 18px; font-weight: 600; color: #111827;">' + projectName + '</div>';
        if (facilityType) {
            html += '<div style="font-size: 13px; color: #4b5563;">' + facilityType + '</div>';
        }
        if (location) {
            html += '<div style="font-size: 13px; color: #4b5563;">' + location + '</div>';
        }
        html += '</div>';

        // Generator Summary Section
        html += sectionHeader('Generator Summary');
        html += resultRow('Total Generator Capacity', fmt(results.totalKW) + ' kW', true);
        html += resultRow('Configuration', fmt(results.generatorKW) + ' kW \u00d7 ' + results.generatorCount + ' units');
        html += resultRow('Load Factor', results.loadFactor + '%');
        html += resultRow('Runtime Requirement', results.runtimeHours + ' hours (' + (Math.round(results.runtimeHours / 24 * 10) / 10) + ' days)');
        html += resultRow('Safety Factor', results.safetyFactor.toFixed(2));

        // Consumption Section
        html += sectionHeader('Fuel Consumption');
        html += resultRow('Consumption Rate', fmt(results.consumptionRate) + ' gal/hr at ' + results.loadFactor + '% load', true);
        html += resultRow('Total Fuel Required', fmt(results.totalFuelRequired) + ' gallons');
        html += resultRow('Per Generator', fmt(results.perGenConsumption) + ' gal/hr');

        // Main Storage Section
        html += sectionHeader('Main Storage');
        html += resultRow('Required Capacity', fmt(results.rawMainTankGallons) + ' gallons (with ' + Math.round((results.safetyFactor - 1) * 100) + '% margin)', true);
        html += resultRow('Suggested Tank Size', fmt(results.suggestedMainTankGallons) + ' gallons');
        html += resultRow('Recommended Tank Type', results.tankType);

        // Day Tank Section
        if (results.includeDayTank && results.dayTank) {
            html += sectionHeader('Day Tank');
            html += resultRow('Capacity Per Generator', fmt(results.dayTank.capacityEach) + ' gallons', true);
            html += resultRow('Total Day Tank Volume', fmt(results.dayTank.capacityTotal) + ' gallons');
            html += resultRow('Day Tank Runtime', results.dayTank.runtimeHours + ' hours at ' + results.loadFactor + '% load');

            html += sectionHeader('Transfer System');
            html += resultRow('Transfer Pump', results.transfer.pumpGPM + ' GPM (2\u00d7 consumption)', true);
            html += resultRow('Transfer Line Size', results.transfer.lineSizeFormatted);
        }

        // Fill System
        html += sectionHeader('Fill System');
        html += resultRow('Fill Line Size', results.fillLineSizeFormatted + ' (for ' + results.fillFlowGPM + ' GPM delivery)', true);
        html += resultRow('Est. Fill Time (9,000 gal truck)', '~' + results.fillTimeMinutes + ' minutes');

        // Venting
        html += sectionHeader('Venting');
        html += resultRow('Normal Vent Size', results.ventNormalFormatted, true);
        html += resultRow('Emergency Vent', 'Per NFPA 30 Table 23.5.2.7');

        // Supply Lines
        html += sectionHeader('Supply Lines');
        html += resultRow('Supply/Return Line', results.supplyLineSizeFormatted + ' supply + ' + results.supplyLineSizeFormatted + ' return');
        html += resultRow('Flow Per Generator', results.supplyFlowGPM + ' GPM');

        // Code References
        html += sectionHeader('Applicable Codes & Standards');
        var codes = [
            ['NFPA 110', 'Emergency and Standby Power Systems'],
            ['NFPA 30', 'Flammable and Combustible Liquids Code'],
            ['NFPA 37', 'Stationary Combustion Engines and Gas Turbines'],
            ['UL 142', 'Steel Aboveground Tanks'],
            ['API 650', 'Welded Steel Tanks for Oil Storage'],
            ['API 2000', 'Venting Atmospheric and Low-Pressure Storage Tanks']
        ];
        codes.forEach(function (c) {
            html += '<div style="display: flex; align-items: center; gap: 8px; margin-bottom: 4px;">';
            html += '<span style="font-size: 10px; font-weight: 600; color: #0369a1; background: #f0f9ff; padding: 2px 6px; border-radius: 3px; font-family: monospace;">' + c[0] + '</span>';
            html += '<span style="font-size: 11px; color: #6b7280;">' + c[1] + '</span>';
            html += '</div>';
        });

        // Disclaimer
        html += '<div style="margin-top: 20px; padding: 12px; background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 6px;">';
        html += '<p style="font-size: 10px; color: #6b7280; line-height: 1.6; margin: 0;">This screening-level estimate is for preliminary planning only. Results are based on industry rules of thumb and published code requirements. All fuel system designs must be reviewed and stamped by a licensed Professional Engineer. For detailed fuel system design including P&IDs, equipment specifications, and code compliance documentation, contact Franc Engineering at <strong>www.franc.engineering</strong>.</p>';
        html += '</div>';

        // CTA
        html += '<div style="margin-top: 16px; padding: 16px; background: linear-gradient(135deg, #f0f9ff, #fff); border: 1px solid #bae6fd; border-radius: 8px; text-align: center;">';
        html += '<div style="font-size: 14px; font-weight: 600; color: #0c4a6e; margin-bottom: 4px;">Need a Complete Fuel System Design?</div>';
        html += '<div style="font-size: 11px; color: #4b5563; margin-bottom: 8px;">PE-stamped design packages including P&IDs, specifications, and NFPA compliance documentation.</div>';
        html += '<div style="font-size: 12px; font-weight: 600; color: #0284c7;">www.franc.engineering</div>';
        html += '</div>';

        html += '</div>'; // close wrapper

        return html;
    }

    function sectionHeader(title) {
        return '<div style="font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: #9ca3af; margin-top: 16px; margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px solid #f3f4f6;">' + title + '</div>';
    }

    function resultRow(label, value, highlight) {
        var bg = highlight ? 'background: #f0f9ff; margin: 2px -8px; padding: 4px 8px; border-radius: 4px;' : '';
        return '<div style="display: flex; justify-content: space-between; align-items: baseline; padding: 3px 0; ' + bg + '">'
            + '<span style="font-size: 12px; color: #4b5563;">' + label + '</span>'
            + '<span style="font-size: 12px; font-weight: 600; color: #111827; text-align: right;">' + value + '</span>'
            + '</div>';
    }

    /**
     * Generate and download the PDF
     */
    function generatePDF(results, projectInfo, email) {
        // Load html2pdf.js dynamically if not already loaded
        if (typeof html2pdf === 'undefined') {
            var script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
            script.onload = function () {
                createPDF(results, projectInfo, email);
            };
            script.onerror = function () {
                alert('Failed to load PDF library. Please check your internet connection and try again.');
            };
            document.head.appendChild(script);
        } else {
            createPDF(results, projectInfo, email);
        }
    }

    function createPDF(results, projectInfo, email) {
        var reportHTML = buildReportHTML(results, projectInfo);

        var container = document.createElement('div');
        container.innerHTML = reportHTML;
        container.style.position = 'absolute';
        container.style.left = '-9999px';
        document.body.appendChild(container);

        var projectName = projectInfo.name || 'Fuel-System-Sizing';
        var filename = projectName.replace(/[^a-zA-Z0-9]/g, '-') + '-Report.pdf';

        var opt = {
            margin: [10, 10, 10, 10],
            filename: filename,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true },
            jsPDF: { unit: 'mm', format: 'letter', orientation: 'portrait' }
        };

        html2pdf().set(opt).from(container).save().then(function () {
            document.body.removeChild(container);
        });

        // Log the email capture (in production, send to backend/Airtable)
        if (email) {
            console.log('[Lead Capture] Email: ' + email + ' | Project: ' + projectName);
            // In production: send to email service or Airtable
            // fetch('/api/leads', { method: 'POST', body: JSON.stringify({ email, project: projectName }) });
        }
    }

    // ── Public API ─────────────────────────────────────────────
    return {
        generatePDF: generatePDF
    };

})();
