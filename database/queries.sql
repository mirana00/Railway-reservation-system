
USE RailwayReservation;

-- =====================================================
-- 1. BOOKING DETAILS USING MULTIPLE JOINS
-- Demonstrates: INNER JOIN, LEFT JOIN
-- =====================================================

SELECT
    b.booking_reference,
    p.full_name AS passenger_name,
    t.train_name,
    t.train_number,
    tr.journey_date,
    boarding.station_name AS boarding_station,
    destination.station_name AS destination_station,
    s.seat_number,
    c.coach_number,
    tc.class_name,
    tk.fare_amount,
    tk.ticket_status,
    pay.payment_status
FROM Booking b
JOIN Passenger p ON b.passenger_id = p.passenger_id
JOIN TrainRun tr ON b.run_id = tr.run_id
JOIN Train t ON tr.train_id = t.train_id
JOIN Ticket tk ON b.booking_id = tk.booking_id
JOIN Seat s ON tk.seat_id = s.seat_id
JOIN Coach c ON s.coach_id = c.coach_id
JOIN TrainClass tc ON c.class_id = tc.class_id
JOIN Station boarding ON tk.boarding_station_id = boarding.station_id
JOIN Station destination ON tk.destination_station_id = destination.station_id
LEFT JOIN Payment pay ON b.booking_id = pay.booking_id;


-- =====================================================
-- 2. TOTAL SUCCESSFUL REVENUE BY TRAIN
-- Demonstrates: SUM, GROUP BY, JOIN
-- =====================================================

SELECT
    t.train_name,
    t.train_number,
    COUNT(DISTINCT b.booking_id) AS total_bookings,
    SUM(pay.amount) AS total_revenue
FROM Payment pay
JOIN Booking b ON pay.booking_id = b.booking_id
JOIN TrainRun tr ON b.run_id = tr.run_id
JOIN Train t ON tr.train_id = t.train_id
WHERE pay.payment_status IN ('Success', 'Successful')
GROUP BY t.train_id, t.train_name, t.train_number
ORDER BY total_revenue DESC;


-- =====================================================
-- 3. PASSENGERS WITH TWO OR MORE BOOKINGS
-- Demonstrates: COUNT, GROUP BY, HAVING
-- =====================================================

SELECT
    p.passenger_id,
    p.full_name,
    p.email,
    COUNT(b.booking_id) AS total_bookings
FROM Passenger p
JOIN Booking b ON p.passenger_id = b.passenger_id
GROUP BY p.passenger_id, p.full_name, p.email
HAVING COUNT(b.booking_id) >= 2;


-- =====================================================
-- 4. TRAIN SEAT OCCUPANCY
-- Demonstrates: COUNT, subquery, calculated fields
-- =====================================================

SELECT
    tr.run_id,
    t.train_name,
    tr.journey_date,

    (
        SELECT COUNT(*)
        FROM Ticket tk
        JOIN Booking b ON tk.booking_id = b.booking_id
        WHERE b.run_id = tr.run_id
          AND tk.ticket_status = 'Active'
    ) AS booked_seats,

    (
        SELECT COUNT(*)
        FROM TrainClass tc
        JOIN Coach c ON tc.class_id = c.class_id
        JOIN Seat s ON c.coach_id = s.coach_id
        WHERE tc.train_id = tr.train_id
    ) AS total_seats

FROM TrainRun tr
JOIN Train t ON tr.train_id = t.train_id
ORDER BY tr.journey_date;


-- =====================================================
-- 5. TICKETS WITH ABOVE-AVERAGE FARE
-- Demonstrates: Subquery, AVG
-- =====================================================

SELECT
    ticket_id,
    booking_id,
    passenger_id,
    fare_amount,
    ticket_status
FROM Ticket
WHERE fare_amount > (
    SELECT AVG(fare_amount)
    FROM Ticket
);


-- =====================================================
-- 6. PASSENGER BOOKING SUMMARY USING CTE
-- Demonstrates: WITH (CTE), COUNT, GROUP BY
-- =====================================================

WITH PassengerBookingSummary AS (
    SELECT
        p.passenger_id,
        p.full_name,
        COUNT(b.booking_id) AS total_bookings,
        COALESCE(SUM(b.total_amount), 0) AS total_amount
    FROM Passenger p
    LEFT JOIN Booking b
        ON p.passenger_id = b.passenger_id
    GROUP BY p.passenger_id, p.full_name
)

SELECT
    passenger_id,
    full_name,
    total_bookings,
    total_amount
FROM PassengerBookingSummary
ORDER BY total_bookings DESC;


-- =====================================================
-- 7. CANCELLATION AND REFUND REPORT
-- Demonstrates: Multiple JOINs, filtering
-- =====================================================

SELECT
    ca.cancellation_id,
    b.booking_reference,
    p.full_name AS passenger_name,
    t.train_name,
    tk.ticket_id,
    ca.cancellation_date,
    ca.refund_amount,
    ca.refund_status
FROM Cancellation ca
JOIN Ticket tk ON ca.ticket_id = tk.ticket_id
JOIN Booking b ON tk.booking_id = b.booking_id
JOIN Passenger p ON b.passenger_id = p.passenger_id
JOIN TrainRun tr ON b.run_id = tr.run_id
JOIN Train t ON tr.train_id = t.train_id
ORDER BY ca.cancellation_date DESC;


-- =====================================================
-- 8. CLASS-WISE SEAT AVAILABILITY
-- Demonstrates: LEFT JOIN, COUNT, GROUP BY
-- =====================================================

SELECT
    t.train_name,
    tc.class_name,
    COUNT(s.seat_id) AS total_seats,
    COUNT(
        CASE
            WHEN tk.ticket_status = 'Active'
            THEN tk.ticket_id
        END
    ) AS booked_seats,
    COUNT(s.seat_id) -
    COUNT(
        CASE
            WHEN tk.ticket_status = 'Active'
            THEN tk.ticket_id
        END
    ) AS available_seats

FROM Train t
JOIN TrainClass tc ON t.train_id = tc.train_id
JOIN Coach c ON tc.class_id = c.class_id
JOIN Seat s ON c.coach_id = s.coach_id
LEFT JOIN Ticket tk ON s.seat_id = tk.seat_id
GROUP BY t.train_id, t.train_name, tc.class_id, tc.class_name
ORDER BY t.train_name, tc.class_name;
