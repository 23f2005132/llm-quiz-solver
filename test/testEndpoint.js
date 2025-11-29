const axios = require('axios');

const TEST_EMAIL = '23f2005132@ds.study.iitm.ac.in';
const TEST_SECRET = 'Qwerty123';
const ENDPOINT = 'http://localhost:7860/quiz';

async function runTests() {
    console.log('=== Testing Quiz Endpoint ===\n');

    // Test 1: Invalid JSON (400)
    console.log('Test 1: Invalid JSON');
    try {
        await axios.post(ENDPOINT, 'invalid json', {
            headers: { 'Content-Type': 'application/json' }
        });
        console.log('❌ FAILED: Should return 400');
    } catch (error) {
        if (error.response && error.response.status === 400) {
            console.log('✓ PASSED: Returns 400 for invalid JSON\n');
        } else {
            console.log('❌ FAILED: Wrong status code\n');
        }
    }

    // Test 2: Invalid secret (403)
    console.log('Test 2: Invalid secret');
    try {
        const response = await axios.post(ENDPOINT, {
            email: TEST_EMAIL,
            secret: 'wrong_secret',
            url: 'https://example.com'
        });
        console.log('❌ FAILED: Should return 403');
    } catch (error) {
        if (error.response && error.response.status === 403) {
            console.log('✓ PASSED: Returns 403 for invalid secret\n');
        } else {
            console.log('❌ FAILED: Wrong status code\n');
        }
    }

    // Test 3: Valid request (200)
    console.log('Test 3: Valid request with demo URL');
    try {
        const response = await axios.post(ENDPOINT, {
            email: TEST_EMAIL,
            secret: TEST_SECRET,
            url: 'https://tds-llm-analysis.s-anand.net/demo'
        });

        if (response.status === 200) {
            console.log('✓ PASSED: Returns 200 for valid request');
            console.log('Response:', response.data);
        } else {
            console.log('❌ FAILED: Wrong status code');
        }
    } catch (error) {
        console.log('❌ FAILED:', error.message);
    }

    console.log('\n=== Tests Complete ===');
}

// Run tests
runTests().catch(console.error);
