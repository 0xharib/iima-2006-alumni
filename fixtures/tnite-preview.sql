-- Fictional content for the isolated T-NITE preview only.
INSERT INTO roster(id,name,dorm,nickname) VALUES
(3,'Mira Marquee (preview)','Demo',''),(4,'Ravi Rhythm (preview)','Demo',''),
(5,'Tara Tempo (preview)','Demo',''),(6,'Dev Duet (preview)','Demo','');
INSERT INTO members(id,role,invited) VALUES(3,'member',1),(4,'member',1),(5,'member',1),(6,'member',1);
INSERT INTO roster_sections VALUES (1,'D'),(2,'A'),(3,'A'),(4,'B'),(5,'C'),(6,'D');
INSERT INTO reunion_tracker(member,status,spouse,children) VALUES (3,'attending',0,0),(4,'attending',1,1),(5,'attending',0,0),(6,'attending',1,0);
UPDATE reunion_sections SET lead=3,message='Bring the chorus. We have the beat.',featured='Sample act · A cappella across the decades' WHERE section='A';
UPDATE reunion_sections SET lead=4,message='There is always room for one more dancer.',featured='Sample act · Family dance relay' WHERE section='B';
UPDATE reunion_sections SET lead=5,message='Give the back row something to sing.',featured='Sample act · The dorm-room band' WHERE section='C';
UPDATE reunion_sections SET lead=6,message='Our opening line needs a punchline.',featured='Sample act · Campus sketch night' WHERE section='D';
INSERT INTO reunion_acts(member,section,title,performer,minutes,teaser,request_key) VALUES
(4,'B','Family dance relay','Group',3,'Looking for another dancer for the finale.','sample-b'),
(5,'C','Dorm-room band','Group',null,'','sample-c');
