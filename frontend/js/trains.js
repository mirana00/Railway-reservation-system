
const API = '/api/trains/all';

const trainTable = document.getElementById('trainTable');
const message = document.getElementById('message');

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[char]);
}

async function loadTrains() {
    try {
        const response = await fetch(API);
        const trains = await response.json();

        if (!response.ok) {
            throw new Error(trains.error || 'Could not load trains.');
        }

        if (trains.length === 0) {
            message.textContent = 'No active trains found.';
            return;
        }

        message.classList.add('hidden');

        trainTable.innerHTML = trains.map(train => `
            <tr class="hover:bg-slate-50">
                <td class="p-4 font-semibold">
                    ${escapeHTML(train.train_name)}
                </td>

                <td class="p-4">
                    ${escapeHTML(train.train_number)}
                </td>

                <td class="p-4">
                    ${escapeHTML(train.train_type || 'N/A')}
                </td>

                <td class="p-4">
                    ${escapeHTML(train.origin_station || 'N/A')}
                    →
                    ${escapeHTML(train.destination_station || 'N/A')}
                </td>

                <td class="p-4">
                    ${escapeHTML(train.journey_date || 'No upcoming run')}
                </td>

                <td class="p-4">
                    ${escapeHTML(train.scheduled_departure || 'N/A')}
                </td>

                <td class="p-4">
                    ${escapeHTML(train.scheduled_arrival || 'N/A')}
                </td>
            </tr>
        `).join('');

    } catch (error) {
        console.error(error);
        message.textContent = error.message;
        message.classList.add('text-red-600');
    }
}

loadTrains();
