const { chromium } = require('playwright');
const axios = require('axios');
const llmClient = require('./llmClient');
const { parseTask } = require('./taskParser');
const scrapingSolver = require('./solvers/scrapingSolver');
const apiSolver = require('./solvers/apiSolver');
const dataSolver = require('./solvers/dataSolver');
const visualizationSolver = require('./solvers/visualizationSolver');

/**
 * Main quiz solver orchestrator
 */
async function solveQuiz(initialUrl, email, secret) {
    const TIMEOUT = 3 * 60 * 1000; // 3 minutes per question

    let currentUrl = initialUrl;
    let browser = null;
    let context = null;
    let consecutiveFailures = 0;

    try {
        console.log(`\n=== Starting quiz chain: ${initialUrl} ===`);

        // Launch browser once for entire quiz chain
        browser = await chromium.launch({
            headless: true
        });

        // Create a new context (like an incognito window)
        context = await browser.newContext();

        // Indefinite loop - continues until no next URL is provided
        while (currentUrl) {
            // Reset timer for EACH question
            const questionStartTime = Date.now();
            let questionSolved = false;
            let retryCount = 0;
            let lastError = null;

            console.log(`\n--- New Question: ${currentUrl} ---`);

            // Retry loop for current question
            while (!questionSolved) {
                // Check per-question timeout
                if (Date.now() - questionStartTime > TIMEOUT) {
                    console.log('Question timeout reached (3 minutes). Moving to next if available.');
                    break;
                }

                try {
                    console.log(`Attempt ${retryCount + 1} for: ${currentUrl}`);

                    // Extract quiz instructions
                    const instructions = await extractInstructions(context, currentUrl);
                    console.log('Instructions extracted:', instructions.substring(0, 100) + '...');

                    // Parse task
                    const taskInfo = await parseTask(instructions);
                    taskInfo.email = email; // Pass email for context (needed for demo2)

                    // Add context if retrying
                    if (retryCount > 0) {
                        taskInfo.previousAttemptFailed = true;
                        taskInfo.retryCount = retryCount;
                        // Add previous error if available (need to track it)
                        if (lastError) {
                            taskInfo.previousError = lastError;
                            // Append error to operation instructions for LLM visibility
                            taskInfo.operation += `\n\nPREVIOUS ATTEMPT FAILED. ERROR: ${lastError}. PLEASE ADJUST YOUR APPROACH.`;
                        }
                    }

                    // Solve based on task type
                    let answer;
                    switch (taskInfo.taskType) {
                        case 'scraping':
                            answer = await scrapingSolver.solve(taskInfo, context, currentUrl);
                            break;
                        case 'api':
                            answer = await apiSolver.solve(taskInfo, currentUrl);
                            break;
                        case 'data_processing':
                        case 'analysis':
                            // Pass current URL as base URL for resolving relative URLs
                            answer = await dataSolver.solve(taskInfo, currentUrl);
                            break;
                        case 'visualization':
                            answer = await visualizationSolver.solve(taskInfo);
                            break;
                        default:
                            answer = await llmClient.solveDataTask(instructions, taskInfo.operation);
                    }

                    console.log('Answer generated:', answer);

                    // Submit answer
                    let submitUrl = taskInfo.submitUrl;

                    // Safety check: if submit URL is same as current URL (or empty), default to /submit
                    // Also check if submit URL doesn't contain 'submit' keyword (heuristic for this challenge)
                    if (!submitUrl || submitUrl === currentUrl || currentUrl.includes(submitUrl) || !submitUrl.toLowerCase().includes('submit')) {
                        console.log('Submit URL matches current URL or looks invalid. Defaulting to /submit');
                        submitUrl = '/submit';
                    }

                    const result = await submitAnswer(submitUrl, email, secret, currentUrl, answer);
                    console.log('Submission result:', result);

                    if (result.correct) {
                        console.log('✓ Answer correct!');
                        currentUrl = result.url || null; // Get next URL
                        questionSolved = true;
                        consecutiveFailures = 0;
                    } else {
                        console.log('✗ Answer incorrect:', result.reason);

                        // Check if we have time to retry
                        const timeElapsed = Date.now() - questionStartTime;
                        if (timeElapsed < TIMEOUT - 30000) { // If > 30s remaining
                            console.log('Retrying question...');
                            lastError = `Previous answer was incorrect. Reason: ${result.reason}`;
                            retryCount++;
                            // Small delay before retry
                            await new Promise(r => setTimeout(r, 2000));
                        } else {
                            console.log('Not enough time to retry. Moving on.');
                            // Even if failed, try to get next URL if provided in error response
                            currentUrl = result.url || null;
                            questionSolved = true; // Exit retry loop
                        }
                    }

                } catch (error) {
                    console.error('Error processing question:', error.message);

                    // Check if we have time to retry
                    const timeElapsed = Date.now() - questionStartTime;
                    if (timeElapsed < TIMEOUT - 30000) { // If > 30s remaining
                        console.log('Error encountered, but time remaining. Retrying...');
                        lastError = `Previous attempt failed with error: ${error.message}`;
                        retryCount++;
                        consecutiveFailures++;

                        // If too many consecutive failures, abort
                        if (consecutiveFailures >= 3) {
                            console.log('Too many consecutive failures. Aborting chain.');
                            currentUrl = null;
                            questionSolved = true;
                        } else {
                            // Wait a bit before retrying
                            await new Promise(r => setTimeout(r, 2000));
                            // Continue retry loop (don't set questionSolved = true)
                        }
                    } else {
                        console.log('Error encountered and not enough time to retry. Moving on.');
                        questionSolved = true;
                        currentUrl = null; // End the chain
                    }
                }
            }

            if (!currentUrl) {
                console.log('No next URL provided. Quiz chain complete.');
            }
        }

        console.log('\n=== Quiz completed ===');

    } catch (error) {
        console.error('Fatal quiz solver error:', error);
    } finally {
        if (browser) {
            await browser.close();
        }
    }
}

/**
 * Extract quiz instructions from page
 */
async function extractInstructions(context, url) {
    const page = await context.newPage();

    try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });

        // Wait for content to render
        await page.waitForTimeout(2000);

        // Get all text content
        const content = await page.evaluate(() => {
            return document.body.innerText;
        });

        // Also try to get HTML if base64 encoded
        const htmlContent = await page.evaluate(() => {
            const resultDiv = document.querySelector('#result');
            if (resultDiv) {
                return resultDiv.innerHTML;
            }
            return document.body.innerHTML;
        });

        await page.close();

        // Return the most informative content
        return content.length > htmlContent.length ? content : htmlContent;

    } catch (error) {
        await page.close();
        throw error;
    }
}

/**
 * Submit answer to quiz endpoint
 */
async function submitAnswer(submitUrl, email, secret, quizUrl, answer) {
    try {
        // Resolve relative submit URL
        let targetUrl = submitUrl;
        if (quizUrl && !targetUrl.startsWith('http')) {
            try {
                targetUrl = new URL(targetUrl, quizUrl).href;
                console.log(`Resolved relative submit URL: ${submitUrl} -> ${targetUrl}`);
            } catch (e) {
                console.warn('Failed to resolve relative submit URL:', e.message);
            }
        }

        const payload = {
            email,
            secret,
            url: quizUrl,
            answer
        };

        console.log('Submitting to:', targetUrl);
        console.log('Payload:', JSON.stringify(payload, null, 2));

        const response = await axios.post(targetUrl, payload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 30000
        });

        return response.data;

    } catch (error) {
        console.error('Submission error:', error.message);
        if (error.response) {
            console.error('Response:', error.response.data);
            return error.response.data;
        }
        throw error;
    }
}

module.exports = { solveQuiz };
