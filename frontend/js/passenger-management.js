
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user || user.role !== 'Admin') {
    window.location.href = 'login.html';
}

const form = document.getElementById('passengerForm');
const table = document.getElementById('passengerTable');
const message = document.getElementById('message');
const cancelEdit = document.getElementById('cancelEdit');

let editingId = null;
let passengers = [];

function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    })[char]);
}

async function loadPassengers() {
    try {
        const response = await fetch('/api/admin/passengers', {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error('Could not load passengers.');
        }

        passengers = await response.json();

        table.innerHTML = passengers.map(p => `
            <tr class="border-b hover:bg-slate-50">
                <td class="p-3">${p.passenger_id}</td>
                <td class="p-3">${escapeHTML(p.full_name)}</td>
                <td class="p-3">${escapeHTML(p.email)}</td>
                <td class="p-3">${escapeHTML(p.phone)}</td>
                <td class="p-3">${new Date(p.created_at).toLocaleDateString()}</td>
                <td class="p-3 whitespace-nowrap">
                    <button onclick="editPassenger(${p.passenger_id})"
                        class="bg-amber-500 text-white px-3 py-1 rounded">
                        Edit
                    </button>

                    <button onclick="deletePassenger(${p.passenger_id})"
                        class="bg-red-600 text-white px-3 py-1 rounded">
                        Delete
                    </button>
                </td>
            </tr>
        `).join('');

        if (passengers.length === 0) {
            table.innerHTML = `
                <tr><td colspan="6" class="p-4 text-center">
                    No passengers found.
                </td></tr>`;
        }

    } catch (error) {
        table.innerHTML = `
            <tr><td colspan="6" class="p-4 text-center text-red-600">
                ${escapeHTML(error.message)}
            </td></tr>`;
    }
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const data = {
        fullName: document.getElementById('fullName').value.trim(),
        email: document.getElementById('email').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        password: document.getElementById('password').value
    };

    if (!editingId && !data.password) {
        message.textContent = 'Password is required for a new passenger.';
        message.className = 'mt-4 text-sm text-red-600';
        return;
    }

    try {
        const response = await fetch(
            editingId
                ? `/api/admin/passengers/${editingId}`
                : '/api/admin/passengers',
            {
                method: editingId ? 'PUT' : 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify(data)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Operation failed.');
        }

        message.textContent = result.message;
        message.className = 'mt-4 text-sm text-green-600';

        resetForm();
        loadPassengers();

    } catch (error) {
        message.textContent = error.message;
        message.className = 'mt-4 text-sm text-red-600';
    }
});

function editPassenger(id) {
    const passenger = passengers.find(p => p.passenger_id === id);
    if (!passenger) return;

    editingId = id;

    document.getElementById('fullName').value = passenger.full_name;
    document.getElementById('email').value = passenger.email;
    document.getElementById('phone').value = passenger.phone;
    document.getElementById('password').value = '';
    document.getElementById('password').placeholder =
        'Leave blank to keep current password';

    document.getElementById('formTitle').textContent = 'Edit Passenger';
    cancelEdit.classList.remove('hidden');

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function deletePassenger(id) {
    if (!confirm('Are you sure you want to delete this passenger?')) return;

    try {
        const response = await fetch(`/api/admin/passengers/${id}`, {
            method: 'DELETE',
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Delete failed.');
        }

        message.textContent = result.message;
        message.className = 'mt-4 text-sm text-green-600';
        loadPassengers();

    } catch (error) {
        message.textContent = error.message;
        message.className = 'mt-4 text-sm text-red-600';
    }
}

function resetForm() {
    form.reset();
    editingId = null;

    document.getElementById('formTitle').textContent =
        'Add New Passenger';

    document.getElementById('password').placeholder =
        'Password (required for new passenger)';

    cancelEdit.classList.add('hidden');
}

cancelEdit.addEventListener('click', resetForm);

loadPassengers();
