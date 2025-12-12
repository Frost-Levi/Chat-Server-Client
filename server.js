const net = require('net');
const fs = require('fs');
const readline = require('readline');
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});
const adminPassword = 'admin123';
const orig = console.log;
console.log = (...args) => {
  orig(...args);
  fs.appendFileSync('server.log', args.join(' ') + '\n' );
};

const clients = [];
let clientCounter = 0;

// Helper function to broadcast messages to all clients except sender
function broadcastMessage(sender, message) {
  clients.forEach((client) => {
    if (client !== sender && !client.destroyed && !client.writableEnded) {
      client.write(message);
    }
  });
}

const server = net.createServer((socket) => {
  // Setup new client connection
  socket.setEncoding("utf-8");
  clientCounter++;
  socket.clientId = `Guest${clientCounter}`;
  
  // Welcome the new client
  socket.write('Welcome to the chat room!\nUse /help to see available commands.\n------------------------------------\n');
  socket.write(`You are ${socket.clientId}\n`);
  
  // Add to clients list and notify others
  clients.push(socket);
  broadcastMessage(socket, `${socket.clientId} has joined the chat\n`);
  console.log(`${socket.clientId} connected`);
  // Handle incoming messages
  socket.on('data', (data) => {
    const msg = data.trim();
    
    // Command: Change username
    if (msg.startsWith('/username')) {
      const newName = msg.slice(10).trim();
      if (!newName) {
        socket.write('Usage: /username <newname>\n');
        return;
      }
      if (newName === socket.clientId) {
        socket.write('You are already using that username.\n');
        return;
      }
      // Check if username is already taken by another client
      const nameTaken = clients.find(c => c.clientId === newName && c !== socket);
      if (nameTaken) {
        socket.write(`Username '${newName}' is already taken. Please choose another.\n`);
        return;ee
      }
      const oldName = socket.clientId;
      socket.clientId = newName;
      socket.write(`Your username has been changed to ${socket.clientId}\n`);
      broadcastMessage(socket, `${oldName} changed their name to ${socket.clientId}\n`);
      console.log(`${oldName} changed their name to ${socket.clientId}`);
      return;
    }
    
    // Command: Direct message
    if (msg.startsWith('/dm')) {
      const parts = msg.split(' ');
      const targetName = parts[1];
      const privateMessage = parts.slice(2).join(' ');
      
      if (!targetName || !privateMessage) {
        socket.write('Usage: /dm <username> <message>\n');
        return;
      }
      
      const targetClient = clients.find(c => c.clientId === targetName);
      if (targetClient === socket) {
        socket.write('You cannot send a DM to yourself.\n');
      } else if (targetClient) {
        targetClient.write(`(DM from ${socket.clientId}): ${privateMessage}\n`);
      } else {
        socket.write(`User ${targetName} not found.\n`);
      }
      return;
    }
    
    // Command: Kick user (admin only)
    if (msg.startsWith('/kick')) {
      const parts = msg.split(' ');
      const targetName = parts[1];
      const password = parts[2];
      
      if (parts.length !== 3) {
        socket.write('Usage: /kick <username> <adminPassword>\n');
        return;
      }
      
      if (password !== adminPassword) {
        socket.write('Incorrect admin password.\n');
        return;
      }
      
      const targetClient = clients.find(c => c.clientId === targetName);
      
      if (targetClient === socket) {
        socket.write('You cannot kick yourself.\n');
      } else if (targetClient) {
        targetClient.write('You have been kicked from the chat by the admin.\n');
        targetClient.end();
        
        const index = clients.indexOf(targetClient);
        if (index !== -1) {
          clients.splice(index, 1);
        }
        
        console.log(`${targetClient.clientId} was kicked by ${socket.clientId}.`);
        broadcastMessage(socket, `${targetName} was kicked by admin.\n`);
      } else {
        socket.write(`User ${targetName} not found.\n`);
      }
      return;
    }
    
    // Command: List clients
    if (msg.startsWith('/clientlist')) {
      const clientNames = clients.map(c => c.clientId).join(', ');
      socket.write(`Active connections: ${clients.length}\nConnected clients: ${clientNames}\n`);
      return;
    }
    
    // Command: Help
    if (msg.startsWith('/help')) {
      socket.write(
        `Available commands:\n` +
        `  /username <newname> - Change your username\n` +
        `  /dm <username> <message> - Send a private message to a user\n` +
        `  /clientlist - List all connected clients\n` +
        `  /help - Show this help message\n` +
        `Admin commands:\n` +
        `  /kick <username> <adminPassword> - Kick a user from the chat\n`
      );
      return;
    }
    
    // Unknown command
    if (msg.startsWith('/')) {
      socket.write('Unknown command. Type /help for available commands.\n');
      return;
    }
    
    // Regular message - broadcast to all
    broadcastMessage(socket, `${socket.clientId}: ${msg}\n`);
  });
  
  // Handle client disconnect
  socket.on('close', () => {
    console.log(`${socket.clientId} disconnected`);
    broadcastMessage(socket, `${socket.clientId} has left the chat\n`);
    
    const index = clients.indexOf(socket);
    if (index !== -1) {
      clients.splice(index, 1);
    }
  });
});
server.listen(5000, () => {
  console.log('Server listening on port 5000');
})

server.on('error', (err) => {
    console.error('Server error:', err.message);
});

server.on('close', () => {
    console.log('Server closed');
});
rl.on('line', (input) => {
    if (input.toLowerCase() === '/connections') {
        console.log(`Active connections: ${clients.length}`);
        console.log(`Connected clients: ${clients.map(c => c.clientId).join(', ')}`);
    } else {
        // Send server message to all clients
        clients.forEach((client) => {
            if (!client.destroyed && !client.writableEnded) {
                client.write(`[Server]: ${input}\n`);
            }
        });
        console.log(`[Server]: ${input}`);
    }
});



