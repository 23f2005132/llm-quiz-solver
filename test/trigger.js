const axios = require('axios');

const email = '23f2005132@ds.study.iitm.ac.in';
const secret = 'Qwerty123';
const endpoint = 'http://localhost:7860/quiz';

const url = process.argv[2];

if (!url) {
    console.error('Please provide a URL');
    process.exit(1);
}

console.log(`Triggering quiz for: ${url}`);

axios.post(endpoint, {
    email,
    secret,
    url
})
    .then(response => {
        console.log('Success:', response.data);
    })
    .catch(error => {
        console.error('Error:', error.message);
        if (error.response) {
            console.error('Response:', error.response.data);
        }
    });
