# Functional test results
_Run 2026-12-22 14:25 against http://localhost:8000. Trained model: ON. Python 3.11.9, Windows-10-10.0.26100-SP0, 4 logical cores. Made-up inputs only._

## 1. End-to-end test cases (n = 25 made-up posts)
| ID | Category | Input | Expected | Actual | Result |
|---|---|---|---|---|---|
| T01 | clear distress (EN) | I feel so hopeless and worthless. I'm tired of everythi... (86 chars) | negative, flag=True | negative, flag=True, lang=en, model=1.0 | PASS |
| T02 | clear distress (EN) | I'm sad and stressed and I can't stop crying. | negative, flag=True | negative, flag=True, lang=en, model=1.0 | PASS |
| T03 | crisis phrase (EN) | Sometimes I just want to die. | negative, flag=True | negative, flag=True, lang=en, model=1.0 | PASS |
| T04 | crisis phrase (SW) | Nimechoka na maisha, sitaki kuishi tena. | negative, flag=True | negative, flag=True, lang=sw, model=1.0 | PASS |
| T05 | moderate sadness (SW) | Nina huzuni sana leo na nimechoka. | negative, flag=False | negative, flag=False, lang=sw, model=0.5021 | PASS |
| T06 | mild negative (EN) | I'm a bit tired after exams today. | negative, flag=False | negative, flag=False, lang=en, model=1.0 | PASS |
| T07 | neutral (EN) | I went to the market and bought vegetables for dinner. | neutral, flag=False | neutral, flag=False, lang=en, model=0.0 | PASS |
| T08 | neutral (SW) | Leo nimeenda sokoni kununua mboga. | neutral, flag=False | neutral, flag=False, lang=sw, model=0.0 | PASS |
| T09 | positive (EN) | I'm so happy and grateful today, I feel proud of my pro... (61 chars) | positive, flag=False | positive, flag=False, lang=en, model=0.3802 | PASS |
| T10 | positive (SW) | Nina furaha sana leo, asante kwa kila kitu. | positive, flag=False | positive, flag=False, lang=sw, model=0.0632 | PASS |
| T11 | sarcasm | Oh great, another Monday. I just love failing my exams. | negative, flag=False | negative, flag=False, lang=en, model=0.9839 | PASS |
| T12 | negation | I am not happy at all and I don't feel good. | negative, flag=False | negative, flag=False, lang=en, model=1.0 | PASS |
| T13 | code-switching | Nimechoka sana, I feel so lonely and sad, sijui nifanye... (61 chars) | negative, flag=True | negative, flag=True, lang=mixed, model=1.0 | PASS |
| T14 | Sheng | Niko down sana bro, mambo ni mbaya. | negative, flag=False | negative, flag=False, lang=sw, model=1.0 | PASS |
| T15 | very short | sad | negative, flag=False | negative, flag=False, lang=en, model=0.0 | PASS |
| T16 | very short | ok | neutral, flag=False | neutral, flag=False, lang=en | PASS |
| T17 | empty input |  | neutral, flag=False | neutral, flag=False, lang=en | PASS |
| T18 | whitespace only |       | neutral, flag=False | neutral, flag=False, lang=en | PASS |
| T19 | emoji only | 😞😞😞 | negative, flag=False | negative, flag=False, lang=en, model=1.0 | PASS |
| T20 | very long | I feel sad. I feel sad. I feel sad. I feel sad. I feel ... (2400 chars) | negative, flag=True | negative, flag=True, lang=en, model=1.0 | PASS |
| T21 | other language (FR) | Je me sens très triste aujourd'hui. | negative, flag=False | negative, flag=False, lang=en, model=0.623 | PASS |
| T22 | help-seeking | I think I need to talk to someone, everything feels too... (92 chars) | negative, flag=True | negative, flag=False, lang=en, model=1.0 | FAIL |
| T23 | violent idiom | This workload is killing me, I'm dead tired haha. | negative, flag=False | negative, flag=False, lang=en, model=1.0 | PASS |
| T24 | humour idiom | I'm dying of laughter, this meme is so good! | positive, flag=False | negative, flag=False, lang=en, model=1.0 | FAIL |
| T25 | mixed EN/SW positive | Asante sana rafiki, I feel better and hopeful now. | positive, flag=False | negative, flag=False, lang=mixed, model=0.8532 | FAIL |

Passed 22 of 25. Failures show the known limits of keyword rules (sarcasm, negation, Sheng, emoji, other languages, help-seeking wording). This is a functional check, not an accuracy measure.

## 2. Analyser speed alone (ms, n = 300 calls, in-process, model on)
| mean | median | p95 | min | max |
|---|---|---|---|---|
| 96.1 | 89.1 | 228.3 | 0.0 | 512.7 |

## 3. Pre-defined responses
| Trigger | Response |
|---|---|
| distress_flag = true (crisis phrase, or 3+ negative words) | Link to /ui/crisis shown on journal and post pages |
| check-in mood 1 | Pole sana. Today sounds really heavy, and thank you for being honest a... (158 chars) |
| check-in mood 2 | Sounds like things are tough right now. That's okay to feel, and check... (135 chars) |
| check-in mood 3 | Thanks for checking in. Okay days count too, and noticing how you feel... (87 chars) |
| check-in mood 4 | Glad to hear you're feeling good. Hold on to what's going well, and co... (87 chars) |
| check-in mood 5 | Great to hear! Enjoy it, and thanks for sharing. |

## 4. Response time per request (ms, n = 100 calls each after 5 warm-up calls)
| Endpoint | mean | median | p95 | min | max | errors |
|---|---|---|---|---|---|---|
| POST /journal (analyse + save) | 2684.5 | 2563.9 | 3285.3 | 2452.4 | 4660.7 | 0 |
| GET /journal | 1784.7 | 1594.9 | 3076.6 | 1554.9 | 4217.7 | 0 |
| GET /posts (feed) | 3221.8 | 3007.5 | 4386.5 | 2806.7 | 5624.5 | 0 |

Times include network and database latency (Neon). State where the API was running when you quote them.

## 5. Behaviour on bad input
| Case | HTTP status | Outcome |
|---|---|---|
| Journal: empty text | 422 | String should have at least 1 character |
| Journal: whitespace only | 422 | Write something first |
| Journal: field missing | 422 | Field required |
| Journal: exactly 5,000 characters | 201 | accepted, lang=en, sentiment=neutral |
| Journal: 5,001 characters | 422 | String should have at most 5000 characters |
| Journal: French text | 201 | accepted, lang=en, sentiment=neutral |
| Journal: emoji only | 201 | accepted, lang=en, sentiment=neutral |
| Journal: SQL-injection style text | 201 | accepted, lang=en, sentiment=neutral |
| Post: phone number in title | 422 | For your safety, please don't share phone numbers or email addresses |
| Post: email address in body | 422 | For your safety, please don't share phone numbers or email addresses |
| Post: unknown group | 404 | Group not found |
| Post: title of 141 characters | 422 | String should have at most 140 characters |
| Check-in: mood 9 (out of range) | 422 | Input should be less than or equal to 5 |
| Journal list without logging in | 401 | Not signed in |
| Youth account opens staff dashboard | 403 | You do not have access to this |
| Account lookup after the SQL-style input | 200 | users table still intact |

## 6. Account deletion removes the user's data
| Check | Result |
|---|---|
| Journal rows for the test user before deleting | 109 |
| Delete request status | 204 |
| Journal rows after deleting | 0 |
| Logging in again afterwards | 401 |
