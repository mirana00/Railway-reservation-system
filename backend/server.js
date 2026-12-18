const path = require('path');
const express = require('express');
const cors = require('cors');
const crypto = require('crypto');

const db = require('./db');

const app = express();

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, '../frontend')));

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


const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
