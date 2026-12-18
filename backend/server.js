const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();


const path = require('path');
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const db = require('./db');

const app = express();

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, '../frontend')));



// ================= AUTHENTICATION =================

// Login API
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                error: 'Username and password are required.'
            });
        }

        const [users] = await db.execute(
            `SELECT staff_id, full_name, username,
                    password_hash, role, account_status
             FROM StaffUser
             WHERE username = ?`,
            [username]
        );

        if (users.length === 0) {
            return res.status(401).json({
                error: 'Invalid username or password.'
            });
        }

        const user = users[0];

        if (user.account_status !== 'Active') {
            return res.status(403).json({
                error: 'Your account is inactive.'
            });
        }

        const validPassword = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!validPassword) {
            return res.status(401).json({
                error: 'Invalid username or password.'
            });
        }

        const token = jwt.sign(
            {
                staffId: user.staff_id,
                username: user.username,
                role: user.role
            },
            process.env.JWT_SECRET,
            { expiresIn: '8h' }
        );

        res.json({
            message: 'Login successful!',
            token,
            user: {
                staffId: user.staff_id,
                name: user.full_name,
                username: user.username,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            error: 'Login failed.'
        });
    }
});


// Verify JWT token
function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({
            error: 'Access denied. Please log in.'
        });
    }

    jwt.verify(token, process.env.JWT_SECRET, (error, user) => {
        if (error) {
            return res.status(403).json({
                error: 'Invalid or expired token.'
            });
        }

        req.user = user;
        next();
    });
}


// Check user role
function authorizeRole(...roles) {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({
                error: 'You do not have permission to access this resource.'
            });
        }

        next();
    };
}


// Protected test routes
app.get(
    '/api/admin/dashboard',
    authenticateToken,
    authorizeRole('Admin'),
    (req, res) => {
        res.json({
            message: 'Welcome to the Admin dashboard!'
        });
    }
);

app.get(
    '/api/staff/dashboard',
    authenticateToken,
    authorizeRole('Admin', 'Staff'),
    (req, res) => {
        res.json({
            message: 'Welcome to the Staff dashboard!'
        });
    }
);



// ================= STAFF MANAGEMENT =================

// Get all staff accounts (Admin only)
app.get(
    '/api/admin/staff',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const [staff] = await db.execute(
                `SELECT staff_id, full_name, username, role,
                        account_status, created_at
                 FROM StaffUser
                 ORDER BY staff_id DESC`
            );

            res.json(staff);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not fetch staff.' });
        }
    }
);


// Create a staff account (Admin only)
app.post(
    '/api/admin/staff',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { fullName, username, password, role } = req.body;

            if (!fullName || !username || !password || !role) {
                return res.status(400).json({
                    error: 'All fields are required.'
                });
            }

            if (!['Admin', 'Staff'].includes(role)) {
                return res.status(400).json({ error: 'Invalid role.' });
            }

            if (password.length < 6) {
                return res.status(400).json({
                    error: 'Password must be at least 6 characters.'
                });
            }

            const [existing] = await db.execute(
                'SELECT staff_id FROM StaffUser WHERE username = ?',
                [username]
            );

            if (existing.length > 0) {
                return res.status(409).json({
                    error: 'Username already exists.'
                });
            }

            const passwordHash = await bcrypt.hash(password, 10);

            await db.execute(
                `INSERT INTO StaffUser
                 (full_name, username, password_hash, role)
                 VALUES (?, ?, ?, ?)`,
                [fullName, username, passwordHash, role]
            );

            res.status(201).json({
                message: 'Account created successfully!'
            });

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not create account.' });
        }
    }
);


// Activate or deactivate an account (Admin only)
app.patch(
    '/api/admin/staff/:id/status',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { status } = req.body;
            const staffId = req.params.id;

            if (!['Active', 'Inactive'].includes(status)) {
                return res.status(400).json({
                    error: 'Invalid account status.'
                });
            }

            if (Number(staffId) === req.user.staffId) {
                return res.status(400).json({
                    error: 'You cannot deactivate your own account.'
                });
            }

            const [result] = await db.execute(
                'UPDATE StaffUser SET account_status = ? WHERE staff_id = ?',
                [status, staffId]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    error: 'Staff account not found.'
                });
            }

            res.json({ message: `Account ${status.toLowerCase()} successfully.` });

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not update account.' });
        }
    }
);

// Get all tickets (Admin and Staff)
app.get(
    '/api/staff/tickets',
    authenticateToken,
    authorizeRole('Admin', 'Staff'),
    async (req, res) => {
        try {
            const [tickets] = await db.query(`
                SELECT
                    tk.ticket_id,
                    b.booking_reference,
                    b.booking_date,
                    b.booking_status,

                    p.full_name AS passenger_name,

                    t.train_name,
                    t.train_number,

                    tr.journey_date,
                    tr.scheduled_departure,
                    tr.scheduled_arrival,

                    sf.station_name AS boarding_station,
                    st.station_name AS destination_station,

                    s.seat_number,
                    c.coach_number,
                    tc.class_name,

                    tk.fare_amount,
                    tk.ticket_status,

                    pay.payment_status,
                    pay.payment_method

                FROM Ticket tk

                JOIN Booking b
                    ON tk.booking_id = b.booking_id

                JOIN Passenger p
                    ON tk.passenger_id = p.passenger_id

                JOIN TrainRun tr
                    ON b.run_id = tr.run_id

                JOIN Train t
                    ON tr.train_id = t.train_id

                JOIN Seat s
                    ON tk.seat_id = s.seat_id

                JOIN Coach c
                    ON s.coach_id = c.coach_id

                JOIN TrainClass tc
                    ON c.class_id = tc.class_id

                JOIN Station sf
                    ON tk.boarding_station_id = sf.station_id

                JOIN Station st
                    ON tk.destination_station_id = st.station_id

                LEFT JOIN Payment pay
                    ON b.booking_id = pay.booking_id

                ORDER BY b.booking_date DESC, tk.ticket_id DESC
            `);

            res.json(tickets);

        } catch (error) {
            console.error('Staff tickets error:', error);

            res.status(500).json({
                error: 'Failed to load tickets.'
            });
        }
    }
);

// ================= TRAIN MANAGEMENT =================

// GET all trains
app.get('/api/admin/trains',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const [trains] = await db.execute(
                'SELECT * FROM Train ORDER BY train_id DESC'
            );
            res.json(trains);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not fetch trains.' });
        }
    }
);


// CREATE train
app.post('/api/admin/trains',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { train_name, train_number, train_type, operational_status } = req.body;

            if (!train_name?.trim() || !train_number?.trim()) {
                return res.status(400).json({
                    error: 'Train name and train number are required.'
                });
            }

            const [existing] = await db.execute(
                'SELECT train_id FROM Train WHERE train_number = ?',
                [train_number.trim()]
            );

            if (existing.length) {
                return res.status(409).json({
                    error: 'Train number already exists.'
                });
            }

            await db.execute(
                `INSERT INTO Train
                (train_name, train_number, train_type, operational_status)
                VALUES (?, ?, ?, ?)`,
                [
                    train_name.trim(),
                    train_number.trim(),
                    train_type?.trim() || null,
                    operational_status || 'Active'
                ]
            );

            res.status(201).json({ message: 'Train added successfully!' });

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not add train.' });
        }
    }
);


// UPDATE train
app.put('/api/admin/trains/:id',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { train_name, train_number, train_type, operational_status } = req.body;
            const id = req.params.id;

            if (!train_name?.trim() || !train_number?.trim()) {
                return res.status(400).json({
                    error: 'Train name and number are required.'
                });
            }

            if (!['Active', 'Inactive'].includes(operational_status)) {
                return res.status(400).json({
                    error: 'Invalid operational status.'
                });
            }

            const [existing] = await db.execute(
                'SELECT train_id FROM Train WHERE train_number = ? AND train_id != ?',
                [train_number.trim(), id]
            );

            if (existing.length) {
                return res.status(409).json({
                    error: 'Another train already uses this number.'
                });
            }

            const [result] = await db.execute(
                `UPDATE Train
                 SET train_name = ?, train_number = ?,
                     train_type = ?, operational_status = ?
                 WHERE train_id = ?`,
                [
                    train_name.trim(),
                    train_number.trim(),
                    train_type?.trim() || null,
                    operational_status,
                    id
                ]
            );

            if (!result.affectedRows) {
                return res.status(404).json({ error: 'Train not found.' });
            }

            res.json({ message: 'Train updated successfully!' });

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not update train.' });
        }
    }
);


// DELETE train
app.delete('/api/admin/trains/:id',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const [result] = await db.execute(
                'DELETE FROM Train WHERE train_id = ?',
                [req.params.id]
            );

            if (!result.affectedRows) {
                return res.status(404).json({ error: 'Train not found.' });
            }

            res.json({ message: 'Train deleted successfully!' });

        } catch (error) {
            console.error(error);

            if (error.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(409).json({
                    error: 'Cannot delete this train because it is linked to existing schedules or records. Set it to Inactive instead.'
                });
            }

            res.status(500).json({ error: 'Could not delete train.' });
        }
    }
);


// ================= STATION MANAGEMENT =================

// GET all stations
app.get('/api/admin/stations',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const [stations] = await db.execute(
                'SELECT * FROM Station ORDER BY station_id DESC'
            );

            res.json(stations);
        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not fetch stations.' });
        }
    }
);


// CREATE station
app.post('/api/admin/stations',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { station_name, city } = req.body;

            if (!station_name?.trim() || !city?.trim()) {
                return res.status(400).json({
                    error: 'Station name and city are required.'
                });
            }

            await db.execute(
                'INSERT INTO Station (station_name, city) VALUES (?, ?)',
                [station_name.trim(), city.trim()]
            );

            res.status(201).json({
                message: 'Station added successfully!'
            });

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not add station.' });
        }
    }
);


// UPDATE station
app.put('/api/admin/stations/:id',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { station_name, city } = req.body;

            if (!station_name?.trim() || !city?.trim()) {
                return res.status(400).json({
                    error: 'Station name and city are required.'
                });
            }

            const [result] = await db.execute(
                `UPDATE Station
                 SET station_name = ?, city = ?
                 WHERE station_id = ?`,
                [station_name.trim(), city.trim(), req.params.id]
            );

            if (!result.affectedRows) {
                return res.status(404).json({
                    error: 'Station not found.'
                });
            }

            res.json({ message: 'Station updated successfully!' });

        } catch (error) {
            console.error(error);
            res.status(500).json({ error: 'Could not update station.' });
        }
    }
);


// DELETE station
app.delete('/api/admin/stations/:id',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const [result] = await db.execute(
                'DELETE FROM Station WHERE station_id = ?',
                [req.params.id]
            );

            if (!result.affectedRows) {
                return res.status(404).json({
                    error: 'Station not found.'
                });
            }

            res.json({ message: 'Station deleted successfully!' });

        } catch (error) {
            console.error(error);

            if (error.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(409).json({
                    error: 'Cannot delete this station because it is used in existing routes or bookings.'
                });
            }

            res.status(500).json({ error: 'Could not delete station.' });
        }
    }
);

/* =========================
   PASSENGER MANAGEMENT
========================= */

// Get all passengers
app.get('/api/admin/passengers',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const [rows] = await db.query(`
                SELECT passenger_id, full_name, email, phone, created_at
                FROM Passenger
                ORDER BY passenger_id DESC
            `);

            res.json(rows);
        } catch (error) {
            console.error(error);
            res.status(500).json({ message: 'Failed to load passengers.' });
        }
    }
);

// Add passenger
app.post('/api/admin/passengers',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { fullName, email, phone, password } = req.body;

            if (!fullName || !email || !phone || !password) {
                return res.status(400).json({
                    message: 'All fields are required.'
                });
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                return res.status(400).json({
                    message: 'Enter a valid email address.'
                });
            }

            if (password.length < 6) {
                return res.status(400).json({
                    message: 'Password must be at least 6 characters.'
                });
            }

            const passwordHash = await bcrypt.hash(password, 10);

            await db.query(`
                INSERT INTO Passenger
                (full_name, email, phone, password_hash)
                VALUES (?, ?, ?, ?)
            `, [fullName.trim(), email.trim(), phone.trim(), passwordHash]);

            res.status(201).json({
                message: 'Passenger added successfully.'
            });

        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({
                    message: 'Email or phone number already exists.'
                });
            }

            console.error(error);
            res.status(500).json({ message: 'Failed to add passenger.' });
        }
    }
);

// Update passenger
app.put('/api/admin/passengers/:id',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { fullName, email, phone, password } = req.body;
            const passengerId = req.params.id;

            if (!fullName || !email || !phone) {
                return res.status(400).json({
                    message: 'Name, email and phone are required.'
                });
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                return res.status(400).json({
                    message: 'Enter a valid email address.'
                });
            }

            if (password && password.length < 6) {
                return res.status(400).json({
                    message: 'Password must be at least 6 characters.'
                });
            }

            const [existing] = await db.query(
                'SELECT passenger_id FROM Passenger WHERE passenger_id = ?',
                [passengerId]
            );

            if (existing.length === 0) {
                return res.status(404).json({
                    message: 'Passenger not found.'
                });
            }

            if (password) {
                const passwordHash = await bcrypt.hash(password, 10);

                await db.query(`
                    UPDATE Passenger
                    SET full_name = ?, email = ?, phone = ?, password_hash = ?
                    WHERE passenger_id = ?
                `, [
                    fullName.trim(),
                    email.trim(),
                    phone.trim(),
                    passwordHash,
                    passengerId
                ]);
            } else {
                await db.query(`
                    UPDATE Passenger
                    SET full_name = ?, email = ?, phone = ?
                    WHERE passenger_id = ?
                `, [
                    fullName.trim(),
                    email.trim(),
                    phone.trim(),
                    passengerId
                ]);
            }

            res.json({ message: 'Passenger updated successfully.' });

        } catch (error) {
            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({
                    message: 'Email or phone number already exists.'
                });
            }

            console.error(error);
            res.status(500).json({ message: 'Failed to update passenger.' });
        }
    }
);

// Delete passenger (only if no related records prevent deletion)
app.delete('/api/admin/passengers/:id',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const [result] = await db.query(
                'DELETE FROM Passenger WHERE passenger_id = ?',
                [req.params.id]
            );

            if (result.affectedRows === 0) {
                return res.status(404).json({
                    message: 'Passenger not found.'
                });
            }

            res.json({ message: 'Passenger deleted successfully.' });

        } catch (error) {
            if (error.code === 'ER_ROW_IS_REFERENCED_2') {
                return res.status(409).json({
                    message: 'This passenger has existing bookings or tickets and cannot be deleted.'
                });
            }

            console.error(error);
            res.status(500).json({ message: 'Failed to delete passenger.' });
        }
    }
);

/* =========================
   ADMIN DASHBOARD STATISTICS
========================= */

app.get('/api/admin/dashboard-stats',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const [passengers] = await db.query(`
                SELECT COUNT(*) AS total
                FROM Passenger
            `);

            const [trains] = await db.query(`
                SELECT COUNT(*) AS total
                FROM Train
            `);

            const [bookings] = await db.query(`
                SELECT COUNT(*) AS total
                FROM Booking
            `);

            const [revenue] = await db.query(`
                SELECT COALESCE(SUM(amount), 0) AS total
                FROM Payment
                WHERE LOWER(payment_status) IN
                ('paid', 'completed', 'success', 'successful')
            `);

            const [monthlyBookings] = await db.query(`
                SELECT
                    DATE_FORMAT(booking_date, '%b %Y') AS month,
                    DATE_FORMAT(booking_date, '%Y-%m') AS month_key,
                    COUNT(*) AS total
                FROM Booking
                WHERE booking_date >=
                    DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
                GROUP BY month_key, month
                ORDER BY month_key
            `);

            const [monthlyRevenue] = await db.query(`
                SELECT
                    DATE_FORMAT(payment_date, '%b %Y') AS month,
                    DATE_FORMAT(payment_date, '%Y-%m') AS month_key,
                    COALESCE(SUM(amount), 0) AS total
                FROM Payment
                WHERE LOWER(payment_status) IN
                    ('paid', 'completed', 'success', 'successful')
                AND payment_date >=
                    DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
                GROUP BY month_key, month
                ORDER BY month_key
            `);

            res.json({
                totalPassengers: passengers[0].total,
                totalTrains: trains[0].total,
                totalBookings: bookings[0].total,
                totalRevenue: revenue[0].total,
                monthlyBookings,
                monthlyRevenue
            });

        } catch (error) {
            console.error('Dashboard statistics error:', error);
            res.status(500).json({
                message: 'Failed to load dashboard statistics.'
            });
        }
    }
);


// GET all active trains and their upcoming schedules
app.get('/api/trains/all', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT
                t.train_id,
                t.train_name,
                t.train_number,
                t.train_type,
                t.operational_status,
                tr.run_id,
                tr.journey_date,
                tr.scheduled_departure,
                tr.scheduled_arrival,
                tr.run_status,
                origin.station_name AS origin_station,
                destination.station_name AS destination_station

            FROM Train t

            LEFT JOIN TrainRun tr
                ON t.train_id = tr.train_id
                AND tr.journey_date >= CURDATE()
                AND tr.run_status = 'Scheduled'

            LEFT JOIN TrainStop firstStop
                ON firstStop.train_id = t.train_id
                AND firstStop.stop_order = (
                    SELECT MIN(stop_order)
                    FROM TrainStop
                    WHERE train_id = t.train_id
                )

            LEFT JOIN Station origin
                ON firstStop.station_id = origin.station_id

            LEFT JOIN TrainStop lastStop
                ON lastStop.train_id = t.train_id
                AND lastStop.stop_order = (
                    SELECT MAX(stop_order)
                    FROM TrainStop
                    WHERE train_id = t.train_id
                )

            LEFT JOIN Station destination
                ON lastStop.station_id = destination.station_id

            WHERE t.operational_status = 'Active'

            ORDER BY tr.journey_date, t.train_name
        `);

        res.json(rows);

    } catch (error) {
        console.error('Train list error:', error);
        res.status(500).json({
            error: 'Failed to load trains.'
        });
    }
});


// Get all stations
app.get('/api/stations', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT station_id, station_name, city
            FROM Station
            ORDER BY station_name
        `);

        res.json(rows);

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Failed to load stations.'
        });
    }
});

// Get available classes for a train run
app.get('/api/classes', async (req, res) => {
    try {
        const { runId } = req.query;

        if (!runId || !Number.isInteger(Number(runId))) {
            return res.status(400).json({
                error: 'A valid train run ID is required.'
            });
        }

        const sql = `
            SELECT
                class_id,
                class_code,
                class_name
            FROM TrainClass
            WHERE train_id = (
                SELECT train_id
                FROM TrainRun
                WHERE run_id = ?
            )
            ORDER BY class_id;
        `;

        const [rows] = await db.execute(sql, [runId]);

        res.json({
            count: rows.length,
            classes: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Failed to load train classes.'
        });
    }
});

// app.get('/', (req, res) => {
//     res.send('Railway Reservation System API is running!');
// });

app.get('/api/test-db', async (req, res) => {
    try {
        const [rows] = await db.query(
            'SELECT DATABASE() AS database_name'
        );

        res.json({
            message: 'Database connected successfully!',
            database: rows[0].database_name
        });

    } catch (error) {
        res.status(500).json({
            error: error.message
        });
    }
});


app.get('/api/trains', async (req, res) => {
    try {
        const { from, to, date } = req.query;

        // Validate user input
        if (!from || !to || !date) {
            return res.status(400).json({
                error: 'Please provide from, to and date.'
            });
        }

        if (from.toLowerCase() === to.toLowerCase()) {
            return res.status(400).json({
                error: 'Boarding and destination stations must be different.'
            });
        }

        const sql = `
            SELECT
                t.train_id,
                t.train_name,
                t.train_number,
                tr.run_id,
                tr.journey_date,
                tr.scheduled_departure,
                tr.scheduled_arrival,
                s1.station_name AS boarding_station,
                s2.station_name AS destination_station,
                ts2.distance_from_origin -
                ts1.distance_from_origin AS distance_km

            FROM TrainRun tr

            JOIN Train t
                ON tr.train_id = t.train_id

            JOIN TrainStop ts1
                ON t.train_id = ts1.train_id

            JOIN Station s1
                ON ts1.station_id = s1.station_id

            JOIN TrainStop ts2
                ON t.train_id = ts2.train_id

            JOIN Station s2
                ON ts2.station_id = s2.station_id

            WHERE
                s1.station_name = ?
                AND s2.station_name = ?
                AND tr.journey_date = ?
                AND ts1.stop_order < ts2.stop_order
                AND tr.run_status = 'Scheduled'
                AND t.operational_status = 'Active'

            ORDER BY tr.scheduled_departure;
        `;

        const [rows] = await db.execute(sql, [from, to, date]);

        res.json({
            count: rows.length,
            results: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Failed to search trains.'
        });
    }
});



// Get seats and their availability for a journey
app.get('/api/seats', async (req, res) => {
    try {
        const { runId, classId, from, to } = req.query;

        if (!runId || !classId || !from || !to) {
            return res.status(400).json({
                error: 'Run, class, boarding and destination are required.'
            });
        }

        const sql = `
            SELECT
                s.seat_id,
                s.seat_number,
                s.seat_type,
                c.coach_number,

                CASE WHEN EXISTS (
                    SELECT 1
                    FROM Ticket tk
                    JOIN Booking b
                        ON tk.booking_id = b.booking_id
                    JOIN TrainStop oldFrom
                        ON oldFrom.station_id = tk.boarding_station_id
                    JOIN TrainStop oldTo
                        ON oldTo.station_id = tk.destination_station_id
                    WHERE
                        b.run_id = tr.run_id
                        AND tk.seat_id = s.seat_id
                        AND tk.ticket_status = 'Active'
                        AND oldFrom.train_id = tr.train_id
                        AND oldTo.train_id = tr.train_id
                        AND oldFrom.stop_order < reqTo.stop_order
                        AND oldTo.stop_order > reqFrom.stop_order
                ) THEN 1 ELSE 0 END AS is_booked

            FROM TrainRun tr
            JOIN TrainClass tc
                ON tc.train_id = tr.train_id
            JOIN Coach c
                ON c.class_id = tc.class_id
            JOIN Seat s
                ON s.coach_id = c.coach_id

            JOIN Station fromStation
                ON fromStation.station_name = ?
            JOIN Station toStation
                ON toStation.station_name = ?

            JOIN TrainStop reqFrom
                ON reqFrom.train_id = tr.train_id
                AND reqFrom.station_id = fromStation.station_id

            JOIN TrainStop reqTo
                ON reqTo.train_id = tr.train_id
                AND reqTo.station_id = toStation.station_id

            WHERE
                tr.run_id = ?
                AND tc.class_id = ?
                AND reqFrom.stop_order < reqTo.stop_order

            ORDER BY c.coach_number, s.seat_number;
        `;

        const [rows] = await db.execute(sql, [
            from, to, runId, classId
        ]);

        res.json({
            count: rows.length,
            seats: rows
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            error: 'Failed to load seats.'
        });
    }
});


// GET /api/passengers
app.get('/api/passengers', async (req, res) => {
    try {
        const [rows] = await db.query(`
            SELECT passenger_id, full_name, email
            FROM Passenger
            ORDER BY full_name
        `);

        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Failed to load passengers.'
        });
    }
});

//fare
app.get('/api/fare', async (req, res) => {
    try {
        const { runId, classId, from, to, date } = req.query;

        if (!runId || !classId || !from || !to || !date) {
            return res.status(400).json({
                error: 'Run, class, stations and journey date are required.'
            });
        }

        const sql = `
            SELECT
                f.fare_per_km,
                (tsTo.distance_from_origin -
                 tsFrom.distance_from_origin) AS distance_km
            FROM TrainRun tr
            JOIN TrainClass tc
                ON tc.train_id = tr.train_id
            JOIN Fare f
                ON f.class_id = tc.class_id
            JOIN Station sFrom
                ON sFrom.station_name = ?
            JOIN Station sTo
                ON sTo.station_name = ?
            JOIN TrainStop tsFrom
                ON tsFrom.train_id = tr.train_id
                AND tsFrom.station_id = sFrom.station_id
            JOIN TrainStop tsTo
                ON tsTo.train_id = tr.train_id
                AND tsTo.station_id = sTo.station_id
            WHERE tr.run_id = ?
              AND tc.class_id = ?
              AND tsFrom.stop_order < tsTo.stop_order
              AND f.effective_from <= ?
              AND (
                  f.effective_until IS NULL
                  OR f.effective_until >= ?
              )
            ORDER BY f.effective_from DESC
            LIMIT 1
        `;

        const [rows] = await db.execute(sql, [
            from, to, runId, classId, date, date
        ]);

        if (rows.length === 0) {
            return res.status(404).json({
                error: 'No valid fare found for this journey and class.'
            });
        }

        const farePerKm = Number(rows[0].fare_per_km);
        const distance = Number(rows[0].distance_km);
        const totalFare = farePerKm * distance;

        res.json({
            fare_per_km: farePerKm,
            distance_km: distance,
            total_fare: Number(totalFare.toFixed(2))
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: 'Failed to calculate fare.'
        });
    }
});

//booking
app.post('/api/bookings', async (req, res) => {
    const {
        passengerId,
        runId,
        classId,
        seatId,
        from,
        to,
        date
    } = req.body;

    // Basic input validation
    if (
        !passengerId || !runId || !classId ||
        !seatId || !from || !to || !date
    ) {
        return res.status(400).json({
            error: 'Please provide all booking details.'
        });
    }

    const ids = [passengerId, runId, classId, seatId];

    if (!ids.every(id =>
        Number.isInteger(Number(id)) && Number(id) > 0
    )) {
        return res.status(400).json({
            error: 'Invalid passenger, run, class or seat ID.'
        });
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({
            error: 'Invalid journey date.'
        });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // 1. Verify passenger
        const [passengers] = await connection.execute(
            `SELECT passenger_id
             FROM Passenger
             WHERE passenger_id = ?
             FOR UPDATE`,
            [passengerId]
        );

        if (passengers.length === 0) {
            throw new Error('Passenger not found.');
        }

        // 2. Verify train, class, seat and journey stations.
        // Locking the seat row helps prevent simultaneous bookings.
        const [journeys] = await connection.execute(`
            SELECT
                tr.train_id,
                s.seat_id,
                tc.class_id,
                sf.station_id AS boarding_id,
                st.station_id AS destination_id,
                tsf.stop_order AS from_order,
                tst.stop_order AS to_order,
                (tst.distance_from_origin -
                 tsf.distance_from_origin) AS distance_km
            FROM TrainRun tr
            JOIN TrainClass tc
                ON tc.train_id = tr.train_id
            JOIN Coach c
                ON c.class_id = tc.class_id
            JOIN Seat s
                ON s.coach_id = c.coach_id
            JOIN Station sf
                ON sf.station_name = ?
            JOIN Station st
                ON st.station_name = ?
            JOIN TrainStop tsf
                ON tsf.train_id = tr.train_id
                AND tsf.station_id = sf.station_id
            JOIN TrainStop tst
                ON tst.train_id = tr.train_id
                AND tst.station_id = st.station_id
            WHERE tr.run_id = ?
              AND tc.class_id = ?
              AND s.seat_id = ?
              AND tsf.stop_order < tst.stop_order
            FOR UPDATE
        `, [from, to, runId, classId, seatId]);

        if (journeys.length === 0) {
            throw new Error(
                'Invalid train, class, seat or journey stations.'
            );
        }

        const journey = journeys[0];

        // 3. Check whether this seat is already booked
        // for an overlapping part of this train's journey.
        const [conflicts] = await connection.execute(`
            SELECT tk.ticket_id
            FROM Ticket tk
            JOIN Booking b
                ON b.booking_id = tk.booking_id
            JOIN TrainRun bookedRun
                ON bookedRun.run_id = b.run_id
            JOIN TrainStop oldFrom
                ON oldFrom.train_id = bookedRun.train_id
                AND oldFrom.station_id = tk.boarding_station_id
            JOIN TrainStop oldTo
                ON oldTo.train_id = bookedRun.train_id
                AND oldTo.station_id = tk.destination_station_id
            WHERE b.run_id = ?
              AND tk.seat_id = ?
              AND tk.ticket_status = 'Active'
              AND b.booking_status <> 'Cancelled'
              AND oldFrom.stop_order < ?
              AND oldTo.stop_order > ?
            FOR UPDATE
        `, [
            runId,
            seatId,
            journey.to_order,
            journey.from_order
        ]);

        if (conflicts.length > 0) {
            throw new Error(
                'Sorry, this seat has already been booked.'
            );
        }

        // 4. Get the fare valid for the journey date
        const [fares] = await connection.execute(`
            SELECT fare_per_km
            FROM Fare
            WHERE class_id = ?
              AND effective_from <= ?
              AND (
                  effective_until IS NULL
                  OR effective_until >= ?
              )
            ORDER BY effective_from DESC
            LIMIT 1
        `, [classId, date, date]);

        if (fares.length === 0) {
            throw new Error('No valid fare found.');
        }

        const farePerKm = Number(fares[0].fare_per_km);
        const distance = Number(journey.distance_km);
        const totalFare = Number(
            (farePerKm * distance).toFixed(2)
        );

        // 5. Create booking
        const bookingReference =
            'RR-' + crypto.randomUUID().slice(0, 12).toUpperCase();

        const [bookingResult] = await connection.execute(`
            INSERT INTO Booking (
                passenger_id,
                run_id,
                booking_reference,
                total_amount,
                booking_status
            )
            VALUES (?, ?, ?, ?, 'Confirmed')
        `, [
            passengerId,
            runId,
            bookingReference,
            totalFare
        ]);

        const bookingId = bookingResult.insertId;

        // 6. Create ticket
        await connection.execute(`
            INSERT INTO Ticket (
                booking_id,
                passenger_id,
                seat_id,
                boarding_station_id,
                destination_station_id,
                fare_amount,
                ticket_status
            )
            VALUES (?, ?, ?, ?, ?, ?, 'Active')
        `, [
            bookingId,
            passengerId,
            seatId,
            journey.boarding_id,
            journey.destination_id,
            totalFare
        ]);

        // 7. Create simulated successful payment
        const transactionReference =
            'DEMO-' + crypto.randomUUID();

        await connection.execute(`
            INSERT INTO Payment (
                booking_id,
                amount,
                payment_method,
                payment_status,
                transaction_reference
            )
            VALUES (?, ?, 'Demo', 'Successful', ?)
        `, [
            bookingId,
            totalFare,
            transactionReference
        ]);

        // 8. Commit all three inserts together
        await connection.commit();

        res.status(201).json({
            message: 'Booking completed successfully!',
            booking_id: bookingId,
            booking_reference: bookingReference,
            total_fare: totalFare,
            payment_status: 'Successful'
        });

    } catch (error) {
        await connection.rollback();

        console.error(error);

        res.status(400).json({
            error: error.message || 'Booking failed.'
        });

    } finally {
        connection.release();
    }
});

// Get booking history for a passenger
app.get('/api/bookings/:passengerId', async (req, res) => {
    const passengerId = Number(req.params.passengerId);

    if (!Number.isInteger(passengerId) || passengerId <= 0) {
        return res.status(400).json({
            error: 'Invalid passenger ID.'
        });
    }

    try {
        const [bookings] = await db.execute(`
           SELECT
                     b.booking_id,
                   tk.ticket_id,
                  b.booking_reference,
                b.booking_date,
                b.booking_status,
                b.total_amount,

                t.train_name,
                t.train_number,

                tr.journey_date,
                tr.scheduled_departure,
                tr.scheduled_arrival,

                sf.station_name AS boarding_station,
                st.station_name AS destination_station,

                s.seat_number,
                c.coach_number,
                tc.class_name,

                tk.ticket_status,
                p.payment_status,
                p.payment_method

            FROM Booking b

            JOIN TrainRun tr
                ON b.run_id = tr.run_id

            JOIN Train t
                ON tr.train_id = t.train_id

            JOIN Ticket tk
                ON b.booking_id = tk.booking_id

            JOIN Seat s
                ON tk.seat_id = s.seat_id

            JOIN Coach c
                ON s.coach_id = c.coach_id

            JOIN TrainClass tc
                ON c.class_id = tc.class_id

            JOIN Station sf
                ON tk.boarding_station_id = sf.station_id

            JOIN Station st
                ON tk.destination_station_id = st.station_id

            LEFT JOIN Payment p
                ON b.booking_id = p.booking_id

            WHERE b.passenger_id = ?

            ORDER BY b.booking_date DESC
        `, [passengerId]);

        res.json(bookings);

    } catch (error) {
        console.error('Booking history error:', error);

        res.status(500).json({
            error: 'Could not retrieve booking history.'
        });
    }
});

//ticket cancellation
app.post('/api/cancellations/:ticketId', async (req, res) => {
    const ticketId = Number(req.params.ticketId);

    if (!Number.isInteger(ticketId) || ticketId <= 0) {
        return res.status(400).json({
            error: 'Invalid ticket ID.'
        });
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        // 1. Find and lock the ticket
        const [tickets] = await connection.execute(`
            SELECT
                tk.ticket_id,
                tk.booking_id,
                tk.fare_amount,
                tk.ticket_status
            FROM Ticket tk
            WHERE tk.ticket_id = ?
            FOR UPDATE
        `, [ticketId]);

        if (tickets.length === 0) {
            throw new Error('Ticket not found.');
        }

        const ticket = tickets[0];

        if (ticket.ticket_status !== 'Active') {
            throw new Error('This ticket cannot be cancelled.');
        }

        // 2. Record cancellation and refund
        await connection.execute(`
            INSERT INTO Cancellation (
                ticket_id,
                refund_amount,
                refund_status
            )
            VALUES (?, ?, 'Pending')
        `, [ticketId, ticket.fare_amount]);

        // 3. Record ticket status history
        await connection.execute(`
            INSERT INTO TicketStatusHistory (
                ticket_id,
                old_status,
                new_status
            )
            VALUES (?, 'Active', 'Cancelled')
        `, [ticketId]);

        // 4. Update ticket status
        await connection.execute(`
            UPDATE Ticket
            SET ticket_status = 'Cancelled'
            WHERE ticket_id = ?
        `, [ticketId]);

        // 5. Update booking status if no active tickets remain
        await connection.execute(`
            UPDATE Booking
            SET booking_status = 'Cancelled'
            WHERE booking_id = ?
              AND NOT EXISTS (
                  SELECT 1
                  FROM Ticket
                  WHERE booking_id = ?
                    AND ticket_status = 'Active'
              )
        `, [ticket.booking_id, ticket.booking_id]);

        await connection.commit();

        res.json({
            message: 'Ticket cancelled successfully.',
            ticket_id: ticketId,
            refund_amount: Number(ticket.fare_amount),
            refund_status: 'Pending'
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error('Cancellation error:', error);

        res.status(400).json({
            error: error.message || 'Cancellation failed.'
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});


// ================= ADMIN REPORTS =================

// 1. BOOKING REPORT
app.get('/api/admin/reports/bookings',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { fromDate, toDate, trainId, status } = req.query;

            let sql = `
                SELECT
                    b.booking_id,
                    b.booking_reference,
                    b.booking_date,
                    b.booking_status,
                    b.total_amount,
                    p.full_name AS passenger_name,
                    p.email,
                    t.train_name,
                    t.train_number,
                    tr.journey_date,
                    tr.scheduled_departure,
                    tr.scheduled_arrival,
                    (
                        SELECT COUNT(*)
                        FROM Ticket tk
                        WHERE tk.booking_id = b.booking_id
                    ) AS ticket_count
                FROM Booking b
                JOIN Passenger p ON b.passenger_id = p.passenger_id
                JOIN TrainRun tr ON b.run_id = tr.run_id
                JOIN Train t ON tr.train_id = t.train_id
                WHERE 1 = 1
            `;

            const params = [];

            if (fromDate) {
                sql += ` AND DATE(b.booking_date) >= ?`;
                params.push(fromDate);
            }

            if (toDate) {
                sql += ` AND DATE(b.booking_date) <= ?`;
                params.push(toDate);
            }

            if (trainId) {
                sql += ` AND t.train_id = ?`;
                params.push(trainId);
            }

            if (status) {
                sql += ` AND b.booking_status = ?`;
                params.push(status);
            }

            sql += ` ORDER BY b.booking_date DESC`;

            const [rows] = await db.query(sql, params);
            res.json(rows);

        } catch (error) {
            console.error('Booking report error:', error);
            res.status(500).json({ message: 'Failed to load booking report.' });
        }
    }
);


// 2. REVENUE REPORT
app.get('/api/admin/reports/revenue',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { fromDate, toDate } = req.query;

            let condition = ` WHERE 1 = 1`;
            const params = [];

            if (fromDate) {
                condition += ` AND DATE(payment_date) >= ?`;
                params.push(fromDate);
            }

            if (toDate) {
                condition += ` AND DATE(payment_date) <= ?`;
                params.push(toDate);
            }

            const [summary] = await db.query(`
                SELECT
                    COUNT(*) AS total_payments,
                    COALESCE(SUM(
                        CASE
                            WHEN LOWER(payment_status) IN
                            ('successful', 'success', 'paid', 'completed')
                            THEN amount ELSE 0
                        END
                    ), 0) AS total_revenue,
                   COALESCE(SUM(
    CASE
        WHEN LOWER(payment_status) IN ('pending', 'failed')
        THEN amount ELSE 0
    END
), 0) AS pending_or_failed_amount
                FROM Payment
                ${condition}
            `, params);

            const [breakdown] = await db.query(`
                SELECT
                    payment_method,
                    payment_status,
                    COUNT(*) AS payment_count,
                    COALESCE(SUM(amount), 0) AS total_amount
                FROM Payment
                ${condition}
                GROUP BY payment_method, payment_status
                ORDER BY payment_method
            `, params);

            res.json({
                summary: summary[0],
                breakdown
            });

        } catch (error) {
            console.error('Revenue report error:', error);
            res.status(500).json({ message: 'Failed to load revenue report.' });
        }
    }
);


// 3. TRAIN OCCUPANCY REPORT
app.get('/api/admin/reports/occupancy',
    authenticateToken,
    authorizeRole('Admin'),
    async (req, res) => {
        try {
            const { fromDate, toDate } = req.query;

            let condition = ` WHERE 1 = 1`;
            const params = [];

            if (fromDate) {
                condition += ` AND tr.journey_date >= ?`;
                params.push(fromDate);
            }

            if (toDate) {
                condition += ` AND tr.journey_date <= ?`;
                params.push(toDate);
            }

            const [rows] = await db.query(`
                SELECT
                    report.*,
                    ROUND(
                        CASE
                            WHEN report.total_seats = 0 THEN 0
                            ELSE report.booked_seats * 100.0 /
                                 report.total_seats
                        END, 2
                    ) AS occupancy_percentage
                FROM (
                    SELECT
                        tr.run_id,
                        t.train_name,
                        t.train_number,
                        tr.journey_date,
                        tr.run_status,

                        (
                            SELECT COUNT(*)
                            FROM TrainClass tc
                            JOIN Coach c ON tc.class_id = c.class_id
                            JOIN Seat s ON c.coach_id = s.coach_id
                            WHERE tc.train_id = t.train_id
                        ) AS total_seats,

                        (
                            SELECT COUNT(DISTINCT tk.seat_id)
                            FROM Booking b
                            JOIN Ticket tk ON b.booking_id = tk.booking_id
                            WHERE b.run_id = tr.run_id
                              AND tk.ticket_status = 'Active'
                              AND b.booking_status <> 'Cancelled'
                        ) AS booked_seats

                    FROM TrainRun tr
                    JOIN Train t ON tr.train_id = t.train_id
                    ${condition}
                ) AS report
                ORDER BY report.journey_date DESC
            `, params);

            res.json(rows);

        } catch (error) {
            console.error('Occupancy report error:', error);
            res.status(500).json({ message: 'Failed to load occupancy report.' });
        }
    }
);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
