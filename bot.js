const { Client, LocalAuth } = require('whatsapp-web.js'); // 'Const' ko 'const' se replace kiya
const qrcode = require('qrcode-terminal');

const client = new Client({
    authStrategy: new LocalAuth()
});

const userSessions = {};
const roomPrices = {
    '1': 3000,
    '2': 3500,
    '3': 4000,
    '4': 2000,
    '5': 4500,
    '6': 9000
};
// Ye room types ke names hai jo confirmation message me use honge
const roomNames = {
    '1': '4-share Valley View Room',
    '2': '4-share Mulayangiri View Room',
    '3': '5-share Mulayangiri View Room',
    '4': '2-share Couple Room',
    '5': '4-share Ground Room',
    '6': '12-share Dormitory'
};

function isValidDate(dateString) {
    const regex = /^\d{2}\/\d{2}\/\d{4}$/;
    if (!regex.test(dateString)) return false;
    const [day, month, year] = dateString.split('/').map(Number);
    const date = new Date(year, month - 1, day);
    return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

client.on('qr', qr => {
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('Bot is ready and connected!');
});

client.on('message', async message => {
    const sender = message.from;

    if (!userSessions[sender]) {
        userSessions[sender] = { step: 'ask_name' };
        message.reply("Welcome to *Misty Valley Hotel & Comfort*\n\nWhat's your name?");
        return;
    }

    const session = userSessions[sender];
    const messageBody = message.body.trim();

    if (session.step === 'ask_name') {
        session.name = messageBody;
        session.step = 'ask_alt_number';
        message.reply(`Thank you, ${session.name}. Please provide your alternate contact number.`);
        return;
    }

    if (session.step === 'ask_alt_number') {
        session.alt_number = messageBody;
        session.step = 'ask_checkin_date';
        message.reply(`Great! Now, please enter your checking date in **DD/MM/YYYY** format.`);
        return;
    }

    if (session.step === 'ask_checkin_date') {
        if (!isValidDate(messageBody)) {
            message.reply('❌ Invalid date format. Please use **DD/MM/YYYY**, for example: 25/12/2025');
            return;
        }
        session.checkin_date = messageBody;
        session.step = 'ask_checkout_date';
        message.reply(`And what will be your check out date in **DD/MM/YYYY** format?`);
        return;
    }

    if (session.step === 'ask_checkout_date') {
        if (!isValidDate(messageBody)) {
            message.reply('❌ Invalid date format. Please use **DD/MM/YYYY**, for example: 28/12/2025');
            return;
        }

        const [checkinDay, checkinMonth, checkinYear] = session.checkin_date.split('/').map(Number);
        const checkinDateObj = new Date(checkinYear, checkinMonth - 1, checkinDay);

        const [checkoutDay, checkoutMonth, checkoutYear] = messageBody.split('/').map(Number);
        const checkoutDateObj = new Date(checkoutYear, checkoutMonth - 1, checkoutDay);

        if (checkoutDateObj <= checkinDateObj) {
            message.reply('❌ Checkout date must be after the check-in date. Please enter a valid checkout date.');
            return;
        }

        session.checkout_date = messageBody;
        session.step = 'ask_members';
        message.reply(`How many members?`);
        return;
    }

    if (session.step === 'ask_members') {
        const members = parseInt(messageBody, 10);
        if (isNaN(members) || members <= 0) {
            message.reply('Please enter a valid number for members.');
            return;
        }
        session.members = members;
        session.step = 'ask_room_type';
        const roomOptions = `Please choose a room type by entering the option number (multiple options can be separated by a comma, e.g., 1, 2):\n\n` +
            `1. 4-share Valley View Room (₹${roomPrices['1']})\n` +
            `2. 4-share Mulayangiri View Room (₹${roomPrices['2']})\n` +
            `3. 5-share Mulayangiri View Room (₹${roomPrices['3']})\n` +
            `4. 2-share Couple Room (₹${roomPrices['4']})\n` +
            `5. 4-share Ground Room (₹${roomPrices['5']})\n` +
            `6. 12-share Dormitory (₹${roomPrices['6']})`;
        message.reply(roomOptions);
        return;
    }

    if (session.step === 'ask_room_type') {
        const selectedOptions = messageBody.split(',').map(item => item.trim()); // Input ko split karo
    
        let totalPrice = 0;
        let validOptions = true;
        let selectedRoomNames = [];
    
        // Har option ko check karo
        for (const option of selectedOptions) {
            const price = roomPrices[option];
            const name = roomNames[option];
    
            if (price && name) {
                totalPrice += price;
                selectedRoomNames.push(`${name} (₹${price})`); 
            } else {
                validOptions = false;
                break; // Agar koi bhi invalid option mila, toh loop stop kar do
            }
        }
    
        if (validOptions) {
            session.selected_rooms = selectedRoomNames.join(', ');
            session.total_price = totalPrice;
            
            const thankYouMessage = `*Thank you for sharing your details with us!* ✨\n\n` +
                                    `Your booking for Misty Valley Hotel & Comfort has been received.\n\n` +
                                    `*Booking Details:*\n` +
                                    `Name: ${session.name}\n` +
                                    `Check-in Date: ${session.checkin_date}\n` +
                                    `Check-out Date: ${session.checkout_date}\n` +
                                    `Members: ${session.members}\n` +
                                    `Rooms: ${session.selected_rooms}\n\n` +
                                    `*Total Estimated Price:* ₹${session.total_price}\n\n` +
                                    `Our manager will contact you shortly to confirm your reservation.\n\n` +
                                    `*Manager Contact:* 8296576596\n\n` +
                                    `We look forward to hosting you!`;
    
            message.reply(thankYouMessage);
            delete userSessions[sender];
        } else {
            message.reply('❌ Invalid option. Please choose one or more numbers from 1 to 6, separated by commas (e.g., 1, 2, 4).');
        }
        return;
    }
});

client.initialize();