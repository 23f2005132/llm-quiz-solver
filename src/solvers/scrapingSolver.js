const axios = require('axios');
const llmClient = require('../llmClient');

/**
 * Solve web scraping tasks
 */
async function solve(taskInfo, context) {
    console.log('Scraping solver activated');

    if (!taskInfo.dataSource) {
        throw new Error('No data source URL provided for scraping');
    }

    const page = await context.newPage();

    try {
        console.log('Navigating to:', taskInfo.dataSource);
        await page.goto(taskInfo.dataSource, {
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
