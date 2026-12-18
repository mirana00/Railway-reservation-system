
USE RailwayReservation;

-- 1. PASSENGERS
INSERT INTO Passenger
(passenger_id, full_name, email, phone, password_hash)
VALUES
(1, 'Ayesha Rahman', 'ayesha@gmail.com', '01710000001', 'demo_hash_01'),
(2, 'Nafis Ahmed', 'nafis@gmail.com', '01710000002', 'demo_hash_02'),
(3, 'Sadia Islam', 'sadia@gmail.com', '01710000003', 'demo_hash_03'),
(4, 'Tanvir Hasan', 'tanvir@gmail.com', '01710000004', 'demo_hash_04'),
(5, 'Maliha Chowdhury', 'maliha@gmail.com', '01710000005', 'demo_hash_05');


-- 2. STATIONS
INSERT INTO Station
(station_id, station_name, city)
VALUES
(1, 'Dhaka', 'Dhaka'),
(2, 'Comilla', 'Cumilla'),
(3, 'Chattogram', 'Chattogram'),
(4, 'Brahmanbaria', 'Brahmanbaria'),
(5, 'Sylhet', 'Sylhet'),
(6, 'Tangail', 'Tangail'),
(7, 'Natore', 'Natore'),
(8, 'Rajshahi', 'Rajshahi');


-- 3. TRAINS
INSERT INTO Train
(train_id, train_name, train_number, train_type, operational_status)
VALUES
(1, 'Subarna Express', '701', 'Intercity', 'Active'),
(2, 'Parabat Express', '709', 'Intercity', 'Active'),
(3, 'Silk City Express', '753', 'Intercity', 'Active');


-- 4. TRAIN STOPS
INSERT INTO TrainStop
(train_id, stop_order, station_id, distance_from_origin)
VALUES
-- Subarna Express
(1, 1, 1, 0),
(1, 2, 2, 170),
(1, 3, 3, 346),

-- Parabat Express
(2, 1, 1, 0),
(2, 2, 4, 100),
(2, 3, 5, 319),

-- Silk City Express
(3, 1, 1, 0),
(3, 2, 6, 100),
(3, 3, 7, 250),
(3, 4, 8, 343);


-- 5. TRAIN CLASSES
INSERT INTO TrainClass
(class_id, train_id, class_code, class_name)
VALUES
(1, 1, 'AC', 'AC Chair'),
(2, 1, 'SN', 'Shovon'),
(3, 2, 'AC', 'AC Chair'),
(4, 2, 'SN', 'Shovon'),
(5, 3, 'AC', 'AC Chair'),
(6, 3, 'SN', 'Shovon');


-- 6. COACHES
INSERT INTO Coach
(coach_id, class_id, coach_number)
VALUES
(1, 1, 'A1'),
(2, 2, 'S1'),
(3, 3, 'A1'),
(4, 4, 'S1'),
(5, 5, 'A1'),
(6, 6, 'S1');


-- 7. SEATS
INSERT INTO Seat
(seat_id, coach_id, seat_number, seat_type)
VALUES
(1, 1, 'A1', 'Window'),
(2, 1, 'A2', 'Aisle'),
(3, 1, 'A3', 'Window'),
(4, 1, 'A4', 'Aisle'),

(5, 2, 'S1', 'Window'),
(6, 2, 'S2', 'Aisle'),
(7, 2, 'S3', 'Window'),
(8, 2, 'S4', 'Aisle'),

(9, 3, 'A1', 'Window'),
(10, 3, 'A2', 'Aisle'),
(11, 3, 'A3', 'Window'),
(12, 3, 'A4', 'Aisle'),

(13, 4, 'S1', 'Window'),
(14, 4, 'S2', 'Aisle'),
(15, 4, 'S3', 'Window'),
(16, 4, 'S4', 'Aisle'),

(17, 5, 'A1', 'Window'),
(18, 5, 'A2', 'Aisle'),
(19, 5, 'A3', 'Window'),
(20, 5, 'A4', 'Aisle'),

(21, 6, 'S1', 'Window'),
(22, 6, 'S2', 'Aisle'),
(23, 6, 'S3', 'Window'),
(24, 6, 'S4', 'Aisle');


-- 8. TRAIN RUNS
INSERT INTO TrainRun
(run_id, train_id, journey_date, scheduled_departure,
 scheduled_arrival, run_status)
VALUES
(1, 1, '2026-12-20', '16:00:00', '22:00:00', 'Scheduled'),
(2, 2, '2026-12-21', '06:00:00', '13:00:00', 'Scheduled'),
(3, 3, '2026-12-22', '14:00:00', '20:00:00', 'Scheduled');


-- 9. FARES
INSERT INTO Fare
(fare_id, class_id, fare_per_km, effective_from, effective_until)
VALUES
(1, 1, 2.50, '2026-01-01', NULL),
(2, 2, 1.50, '2026-01-01', NULL),
(3, 3, 2.80, '2026-01-01', NULL),
(4, 4, 1.60, '2026-01-01', NULL),
(5, 5, 2.70, '2026-01-01', NULL),
(6, 6, 1.50, '2026-01-01', NULL);


-- 10. BOOKINGS
INSERT INTO Booking
(booking_id, passenger_id, run_id, booking_reference,
 total_amount, booking_status)
VALUES
(1, 1, 1, 'RR-2026-001', 865.00, 'Confirmed'),
(2, 2, 1, 'RR-2026-002', 264.00, 'Confirmed'),
(3, 3, 2, 'RR-2026-003', 893.20, 'Confirmed'),
(4, 4, 3, 'RR-2026-004', 926.10, 'Cancelled'),
(5, 5, 2, 'RR-2026-005', 160.00, 'Confirmed');


-- 11. TICKETS
INSERT INTO Ticket
(ticket_id, booking_id, passenger_id, seat_id,
 boarding_station_id, destination_station_id,
 fare_amount, ticket_status)
VALUES
(1, 1, 1, 1, 1, 3, 865.00, 'Active'),
(2, 2, 2, 5, 2, 3, 264.00, 'Active'),
(3, 3, 3, 9, 1, 5, 893.20, 'Active'),
(4, 4, 4, 17, 1, 8, 926.10, 'Cancelled'),
(5, 5, 5, 13, 1, 4, 160.00, 'Active');


-- 12. PAYMENTS
INSERT INTO Payment
(payment_id, booking_id, amount, payment_method,
 payment_status, transaction_reference)
VALUES
(1, 1, 865.00, 'bKash', 'Success', 'TXN001'),
(2, 2, 264.00, 'Nagad', 'Success', 'TXN002'),
(3, 3, 893.20, 'Card', 'Success', 'TXN003'),
(4, 4, 926.10, 'bKash', 'Refunded', 'TXN004'),
(5, 5, 160.00, 'Nagad', 'Success', 'TXN005');


-- 13. CANCELLATIONS
INSERT INTO Cancellation
(cancellation_id, ticket_id, refund_amount, refund_status)
VALUES
(1, 4, 926.10, 'Refunded');


-- 14. TICKET STATUS HISTORY
INSERT INTO TicketStatusHistory
(ticket_id, old_status, new_status)
VALUES
(1, NULL, 'Active'),
(2, NULL, 'Active'),
(3, NULL, 'Active'),
(4, NULL, 'Active'),
(4, 'Active', 'Cancelled'),
(5, NULL, 'Active');


-- VERIFY DATA
SELECT 'Passenger' AS table_name, COUNT(*) AS total FROM Passenger
UNION ALL
SELECT 'Station', COUNT(*) FROM Station
UNION ALL
SELECT 'Train', COUNT(*) FROM Train
UNION ALL
SELECT 'TrainStop', COUNT(*) FROM TrainStop
UNION ALL
SELECT 'TrainClass', COUNT(*) FROM TrainClass
UNION ALL
SELECT 'Coach', COUNT(*) FROM Coach
UNION ALL
SELECT 'Seat', COUNT(*) FROM Seat
UNION ALL
SELECT 'TrainRun', COUNT(*) FROM TrainRun
UNION ALL
SELECT 'Booking', COUNT(*) FROM Booking
UNION ALL
SELECT 'Fare', COUNT(*) FROM Fare
UNION ALL
SELECT 'Ticket', COUNT(*) FROM Ticket
UNION ALL
SELECT 'Payment', COUNT(*) FROM Payment
UNION ALL
SELECT 'Cancellation', COUNT(*) FROM Cancellation
UNION ALL
SELECT 'TicketStatusHistory', COUNT(*) FROM TicketStatusHistory;
