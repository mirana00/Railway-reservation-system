
USE RailwayReservation;

-- 1. PASSENGER
CREATE TABLE Passenger (
    passenger_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;


-- 2. STATION
CREATE TABLE Station (
    station_id INT AUTO_INCREMENT PRIMARY KEY,
    station_name VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    UNIQUE (station_name, city)
) ENGINE=InnoDB;


-- 3. TRAIN
CREATE TABLE Train (
    train_id INT AUTO_INCREMENT PRIMARY KEY,
    train_name VARCHAR(100) NOT NULL,
    train_number VARCHAR(20) NOT NULL UNIQUE,
    train_type VARCHAR(50),
    operational_status VARCHAR(20) DEFAULT 'Active'
) ENGINE=InnoDB;


-- 4. TRAIN STOP
CREATE TABLE TrainStop (
    train_id INT NOT NULL,
    stop_order INT NOT NULL,
    station_id INT NOT NULL,
    distance_from_origin DECIMAL(8,2) NOT NULL,

    PRIMARY KEY (train_id, stop_order),
    UNIQUE (train_id, station_id),

    FOREIGN KEY (train_id)
        REFERENCES Train(train_id),

    FOREIGN KEY (station_id)
        REFERENCES Station(station_id)
) ENGINE=InnoDB;


-- 5. TRAIN CLASS
CREATE TABLE TrainClass (
    class_id INT AUTO_INCREMENT PRIMARY KEY,
    train_id INT NOT NULL,
    class_code VARCHAR(20) NOT NULL,
    class_name VARCHAR(50) NOT NULL,

    UNIQUE (train_id, class_code),

    FOREIGN KEY (train_id)
        REFERENCES Train(train_id)
) ENGINE=InnoDB;


-- 6. COACH
CREATE TABLE Coach (
    coach_id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT NOT NULL,
    coach_number VARCHAR(20) NOT NULL,

    UNIQUE (class_id, coach_number),

    FOREIGN KEY (class_id)
        REFERENCES TrainClass(class_id)
) ENGINE=InnoDB;


-- 7. SEAT
CREATE TABLE Seat (
    seat_id INT AUTO_INCREMENT PRIMARY KEY,
    coach_id INT NOT NULL,
    seat_number VARCHAR(10) NOT NULL,
    seat_type VARCHAR(30),

    UNIQUE (coach_id, seat_number),

    FOREIGN KEY (coach_id)
        REFERENCES Coach(coach_id)
) ENGINE=InnoDB;


-- 8. TRAIN RUN
CREATE TABLE TrainRun (
    run_id INT AUTO_INCREMENT PRIMARY KEY,
    train_id INT NOT NULL,
    journey_date DATE NOT NULL,
    scheduled_departure TIME NOT NULL,
    scheduled_arrival TIME NOT NULL,
    run_status VARCHAR(20) DEFAULT 'Scheduled',

    UNIQUE (train_id, journey_date, scheduled_departure),

    FOREIGN KEY (train_id)
        REFERENCES Train(train_id)
) ENGINE=InnoDB;


-- 9. BOOKING
CREATE TABLE Booking (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    passenger_id INT NOT NULL,
    run_id INT NOT NULL,
    booking_reference VARCHAR(30) NOT NULL UNIQUE,
    booking_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
    booking_status VARCHAR(20) DEFAULT 'Pending',

    FOREIGN KEY (passenger_id)
        REFERENCES Passenger(passenger_id),

    FOREIGN KEY (run_id)
        REFERENCES TrainRun(run_id)
) ENGINE=InnoDB;


-- 10. FARE
CREATE TABLE Fare (
    fare_id INT AUTO_INCREMENT PRIMARY KEY,
    class_id INT NOT NULL,
    fare_per_km DECIMAL(8,2) NOT NULL,
    effective_from DATE NOT NULL,
    effective_until DATE,

    FOREIGN KEY (class_id)
        REFERENCES TrainClass(class_id)
) ENGINE=InnoDB;


-- 11. TICKET
CREATE TABLE Ticket (
    ticket_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    passenger_id INT NOT NULL,
    seat_id INT NOT NULL,
    boarding_station_id INT NOT NULL,
    destination_station_id INT NOT NULL,
    fare_amount DECIMAL(10,2) NOT NULL,
    ticket_status VARCHAR(20) DEFAULT 'Active',
    issue_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (booking_id)
        REFERENCES Booking(booking_id),

    FOREIGN KEY (passenger_id)
        REFERENCES Passenger(passenger_id),

    FOREIGN KEY (seat_id)
        REFERENCES Seat(seat_id),

    FOREIGN KEY (boarding_station_id)
        REFERENCES Station(station_id),

    FOREIGN KEY (destination_station_id)
        REFERENCES Station(station_id)
) ENGINE=InnoDB;


-- 12. PAYMENT
CREATE TABLE Payment (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(30) NOT NULL,
    payment_status VARCHAR(20) DEFAULT 'Pending',
    transaction_reference VARCHAR(100) UNIQUE,
    payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (booking_id)
        REFERENCES Booking(booking_id)
) ENGINE=InnoDB;


-- 13. CANCELLATION
CREATE TABLE Cancellation (
    cancellation_id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL UNIQUE,
    cancellation_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    refund_amount DECIMAL(10,2) DEFAULT 0,
    refund_status VARCHAR(20) DEFAULT 'Pending',

    FOREIGN KEY (ticket_id)
        REFERENCES Ticket(ticket_id)
) ENGINE=InnoDB;


-- 14. TICKET STATUS HISTORY
CREATE TABLE TicketStatusHistory (
    history_id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    old_status VARCHAR(20),
    new_status VARCHAR(20) NOT NULL,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (ticket_id)
        REFERENCES Ticket(ticket_id)
) ENGINE=InnoDB;


-- 15. STAFF USER
CREATE TABLE StaffUser (
    staff_id INT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('Admin', 'Staff') NOT NULL,
    account_status ENUM('Active', 'Inactive') DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;


-- VERIFY TABLES
SHOW TABLES;
