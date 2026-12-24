-- Standard, text-only collection. Topic indexes mirror the client's categories.
create table memes (
  id text primary key default gen_random_uuid()::text,
  topic int not null check (topic between 0 and 14),
  language text not null check (language in ('English','Hindi','Hinglish')),
  title text not null,
  caption text not null,
  creator text not null,
  permission text not null,
  source text not null,
  state text not null default 'pending' check (state in ('pending','approved','quarantined','retired')),
  created_at timestamptz not null default now()
);
create unique index meme_duplicate on memes (lower(title), lower(caption), language);

create table meme_reviews (
  meme_id text not null references memes,
  reviewer text references users on delete set null,
  state text not null,
  reason text not null,
  created_at timestamptz not null default now()
);
create table meme_reports (
  user_id text references users on delete cascade,
  meme_id text references memes,
  reason text not null,
  created_at timestamptz not null default now(),
  primary key(user_id,meme_id)
);
-- Keep only the latest signal per card and mark which draws are still current.
create table meme_draws (
  user_id text references users on delete cascade,
  meme_id text references memes,
  current_deck boolean not null default true,
  drawn_at timestamptz not null default now(),
  vote integer check (vote in (-1,0,2,3)),
  reacted_at timestamptz,
  primary key(user_id,meme_id)
);
create index meme_popularity on meme_draws(meme_id) where vote > 0;

-- Original beta fixtures. Translations share a topic, never a reaction.
with seed(topic,en,hi,mix) as (values
(0,'My alarm|The only morning meeting I decline nine times.','मेरा अलार्म|सुबह की इकलौती बैठक जिसे मैं नौ बार टालता हूँ।','Alarm|Subah ki ek meeting jo nau baar postpone hoti hai.'),
(0,'Lost my glasses|Found them in my selfie.','चश्मा खो गया|सेल्फी में मिल गया।','Chashma gum gaya|Selfie mein mil gaya.'),
(0,'Five minutes away|From deciding what to wear.','बस पाँच मिनट|कपड़े चुनने में।','Bas paanch minute|Outfit decide karne mein.'),
(1,'Family wedding|Every aunt is a casting director.','घर की शादी|हर मौसी नायक ढूँढ रही है।','Ghar ki shaadi|Har maasi casting director hai.'),
(1,'Plot twist|The train actually left on time.','कहानी में मोड़|रेलगाड़ी समय पर निकल गई।','Plot twist|Train time par nikal gayi.'),
(1,'Rain scene|My umbrella stole the show.','बारिश का दृश्य|मेरी छतरी छा गई।','Rain scene|Chhatri ne show chura liya.'),
(2,'My sleep schedule|The memorial starts at 3 AM.','मेरी नींद|शोक सभा रात तीन बजे है।','Sleep schedule|Shradhanjali raat teen baje.'),
(2,'Haunted flat|Finally someone to split rent with.','भूतिया मकान|आखिर किराया बाँटने वाला मिला।','Haunted flat|Chalo rent share hoga.'),
(2,'Skeleton in the closet|Still waiting for my refund.','अलमारी का कंकाल|अभी भी पैसे वापस आने का इंतज़ार है।','Almari ka skeleton|Refund ka wait abhi bhi hai.'),
(3,'Character creation|Four hours on eyebrows. Helmet mandatory.','नया खिलाड़ी|चार घंटे भौंहों पर। हेलमेट ज़रूरी।','Naya avatar|Chaar ghante eyebrows pe. Helmet compulsory.'),
(3,'My strongest teammate|The pause button.','सबसे अच्छा साथी|खेल रोकने वाला बटन।','Best teammate|Pause wala button.'),
(3,'Final boss|A battery at one percent.','आखिरी मुकाबला|बैटरी एक प्रतिशत।','Final boss|Battery bas ek percent.'),
(4,'Meeting minutes|Where did the other 57 go?','पाँच मिनट की बैठक|घड़ी का एक घंटा गायब।','Quick call|Ghante bhar ki kahani.'),
(4,'My promotion|From muted to host.','मेरी तरक्की|चुप बैठने से बैठक चलाने तक।','Promotion mil gaya|Mute se host tak.'),
(4,'Friday at five|A wild spreadsheet appears.','शुक्रवार शाम पाँच|अचानक हिसाब की नई फ़ाइल।','Friday shaam paanch|Ek aur spreadsheet aa gayi.'),
(5,'Last over|Even the ceiling fan stopped moving.','आखिरी ओवर|पंखा भी थम गया।','Last over|Pankha bhi ruk gaya.'),
(5,'Street cricket rule|The best bat picks the captain.','गली का नियम|जिसका बल्ला वही कप्तान।','Gully cricket|Jiska bat wahi captain.'),
(5,'Review pending|The neighbour has the ball.','फैसला बाकी है|गेंद पड़ोसी के पास है।','Review pending|Ball padosi ke paas hai.'),
(6,'Love a slow lift|More time to study the buttons.','धीमी लिफ्ट बढ़िया है|बटन पढ़ने का समय मिलता है।','Slow lift mast hai|Buttons padhne ka time milta hai.'),
(6,'Great timing|My bus left while I waved.','क्या सही समय है|हाथ हिलाते ही बस चली गई।','Timing kamaal hai|Haath hilate hi bus nikal gayi.'),
(6,'Wonderful weather|My socks are now soup.','सुहाना मौसम|मोज़े अब शोरबा हैं।','Mast weather|Socks ka soup ban gaya.'),
(7,'Two hearts|One phone charger.','दो दिल|एक चार्जर।','Do dil|Ek charger.'),
(7,'A thoughtful gift|The bigger half of my sandwich.','प्यार की निशानी|मेरे सैंडविच का बड़ा हिस्सा।','Pyaar ka gift|Sandwich ka bada half.'),
(7,'Date night|Forty minutes choosing a movie.','मुलाकात की शाम|चालीस मिनट फ़िल्म चुनने में।','Date night|Film chunne mein chaalis minute.'),
(8,'Group assignment|We picked a group name.','समूह का काम|नाम तय हो गया।','Group project|Naam decide ho gaya.'),
(8,'Library day|My notebook enjoyed the trip.','पुस्तकालय का दिन|कॉपी घूम कर खुश है।','Library day|Notebook ki outing ho gayi.'),
(8,'Exam season|Even dusting seems exciting.','परीक्षा का मौसम|अब सफ़ाई भी मज़ेदार है।','Exam season|Ab dusting bhi fun lagti hai.'),
(9,'My last brain cell|Buffering in portrait mode.','आखिरी खयाल|अभी खुल रहा है।','Aakhri brain cell|Abhi load ho raha hai.'),
(9,'Attention span|Sorry, what were we counting?','ध्यान की अवधि|हम क्या गिन रहे थे?','Attention span|Hum kya count kar rahe the?'),
(9,'Screen time report|I took a screenshot and kept scrolling.','फ़ोन के घंटे|तस्वीर ली और फिर फ़ोन चलाया।','Screen time report|Screenshot liya aur scroll kar diya.'),
(10,'Cat bed review|The box deserves five stars.','बिल्ली का बिस्तर|डिब्बे को पाँच सितारे।','Cat bed review|Dabbe ko five stars.'),
(10,'Dog calendar|Every day is walk day.','कुत्ते का कैलेंडर|हर दिन सैर का दिन।','Dog ka calendar|Roz walk day.'),
(10,'My parrot|The original voice note.','मेरा तोता|चलता फिरता आवाज़ संदेश।','Mera tota|Original voice note.'),
(11,'First push-up|Time for progress pictures.','पहला दंड|अब तस्वीर की बारी।','Pehla push-up|Ab progress photo.'),
(11,'Leg day|The stairs are laughing.','पैरों की कसरत|सीढ़ियाँ हँस रही हैं।','Leg day|Seedhiyaan hans rahi hain.'),
(11,'My personal record|Carried all the groceries in one trip.','मेरा कीर्तिमान|सारा राशन एक बार में उठाया।','Personal best|Saara ration ek trip mein.'),
(12,'Not hungry|Your fries are an exception.','भूख नहीं है|तुम्हारे आलू की बात अलग है।','Bhookh nahi hai|Tumhari fries alag baat hain.'),
(12,'Recipe for two|Me now and me at midnight.','दो लोगों का खाना|अभी वाला मैं और आधी रात वाला मैं।','Recipe for two|Abhi wala main aur midnight wala main.'),
(12,'One more samosa|For symmetry.','एक और समोसा|संतुलन के लिए।','Ek aur samosa|Balance ke liye.'),
(13,'Payday|My rent says thanks.','वेतन का दिन|किराया शुक्रिया कहता है।','Salary day|Rent ne thanks bola.'),
(13,'My savings plan|Stop opening delivery apps.','बचत का तरीका|खाना मँगाने वाला ऐप मत खोलो।','Saving plan|Delivery app mat kholo.'),
(13,'Monthly budget|A short work of fiction.','मासिक बजट|एक छोटी काल्पनिक कहानी।','Monthly budget|Ek short fictional kahani.'),
(14,'First open mic|My loudest fan was on the ceiling.','पहला मंच|सबसे ज़्यादा शोर पंखे ने किया।','Pehla open mic|Sabse loud fan chhat pe tha.'),
(14,'Crowd work|Both audience members know my mum.','मंच से सवाल|दोनों दर्शक माँ को जानते हैं।','Crowd work|Dono audience members mummy ko jaante hain.'),
(14,'Perfect timing|I thought of the punchline on the bus home.','सही समय|घर लौटते हुए मज़ाक सूझा।','Perfect timing|Punchline ghar jaate waqt yaad aayi.')
)
insert into memes(topic,language,title,caption,creator,permission,source,state)
select topic,lang,split_part(body,'|',1),split_part(body,'|',2),'VibeMatch','Original','Beta seed','approved'
from seed cross join lateral (values ('English',en),('Hindi',hi),('Hinglish',mix)) as translations(lang,body);
