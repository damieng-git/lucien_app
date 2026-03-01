-- Seed 100 starter bonus points for each user
INSERT INTO bonus_points (given_by, given_to, points, description)
VALUES ('lucie', 'damien', 100, 'Points de bienvenue');

INSERT INTO bonus_points (given_by, given_to, points, description)
VALUES ('damien', 'lucie', 100, 'Points de bienvenue');
