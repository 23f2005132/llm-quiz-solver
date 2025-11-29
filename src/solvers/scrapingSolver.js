const axios = require('axios');
const llmClient = require('../llmClient');

/**
 * Solve web scraping tasks
 */
async function solve(taskInfo, context, baseUrl) {
    console.log('Scraping solver activated');

    if (!taskInfo.dataSource) {
        throw new Error('No data source URL provided for scraping');
    }

    // Resolve relative URL
    let targetUrl = taskInfo.dataSource;
    if (Array.isArray(targetUrl)) {
        targetUrl = targetUrl[0];
    }
    if (baseUrl && !targetUrl.startsWith('http')) {
        try {
            targetUrl = new URL(targetUrl, baseUrl).href;
            console.log(`Resolved relative URL: ${taskInfo.dataSource} -> ${targetUrl}`);
        } catch (e) {
            console.warn('Failed to resolve relative URL:', e.message);
        }
    }

    const page = await context.newPage();

    try {
        console.log('Navigating to:', targetUrl);
        await page.goto(targetUrl, {
            waitUntil: 'networkidle',
            timeout: 30000
        });

        // Wait for dynamic content
        await new Promise(r => setTimeout(r, 2000));

        // Extract all text content
        const textContent = await page.evaluate(() => {
            return document.body.innerText;
        });

        // Extract tables if present
        const tables = await page.evaluate(() => {
            const tableElements = document.querySelectorAll('table');
            return Array.from(tableElements).map(table => {
                const rows = Array.from(table.querySelectorAll('tr'));
                return rows.map(row => {
                    const cells = Array.from(row.querySelectorAll('td, th'));
                    return cells.map(cell => cell.innerText.trim());
                });
            });
        });

        await page.close();

        // Use LLM to extract answer from scraped data
        const data = tables.length > 0 ? { tables, text: textContent } : textContent;
        return await llmClient.solveDataTask(data, taskInfo.operation);

    } catch (error) {
        await page.close();
        throw error;
    }
}

module.exports = { solve };
