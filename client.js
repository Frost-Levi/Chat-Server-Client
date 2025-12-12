const net = require('net');
const readline = require('readline');
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
});

const client = net.createConnection({ port: 5000 }, () => {
  console.log('Connected');
  console.log('Type "exit" to quit.')
});
client.setEncoding("utf-8");
client.on('data', (data) => {
    process.stdout.write(data);
});
client.on('error', (err) => {
    console.error('Connection error:', err.message);
});
client.on('close', () => {
    console.log('Connection closed');
    rl.close();
    process.exit();
});
rl.on('line', (input) => {
    if (input.toLowerCase() === 'exit') {
        client.end();
        return;
    }
    client.write(input);
});
