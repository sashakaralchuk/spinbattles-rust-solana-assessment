### backend cargo test run
```
yy@yys-MacBook-Pro backend % cargo test
   Compiling spinbattles-backend v0.1.0 (/Users/yy/dev/python/spinbattles-rust-solana-assessment/backend)
    Finished `test` profile [unoptimized + debuginfo] target(s) in 0.66s
     Running unittests src/bin/keygen.rs (target/debug/deps/keygen-097a9bb27fa8cfdd)

running 0 tests

test result: ok. 0 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s

     Running unittests src/main.rs (target/debug/deps/spinbattles_backend-85fbaf4223b9fc8b)

running 5 tests
test services::reward_service::tests::verify_signature_rejects_invalid_pubkey ... ok
test services::reward_service::tests::rejects_wrong_wallet_message ... ok
test services::reward_service::tests::rejects_empty_wallet_message ... ok
test services::reward_service::tests::rejects_valid_message_but_bad_signature ... ok
test services::reward_service::tests::verify_signature_rejects_wrong_message ... ok

test result: ok. 5 passed; 0 failed; 0 ignored; 0 measured; 0 filtered out; finished in 0.00s
```
### program npm test run
```
yy@yys-MacBook-Pro program % npm test

> test
> tsx --test tests/*.ts

▶ spinbattles
  ✔ builds the exact backend authorization message verified by claim_reward (60.870291ms)
  ✔ rejects a signature produced by a different backend signer (4.009834ms)
  ✔ a valid signature only verifies against the exact message it signed (7.275625ms)
  ✔ allows a claim at exactly the maximum allowed amount (2.996833ms)
  ✔ documents the maximum claim amount boundary enforced on-chain (0.080125ms)
  ✔ constructs a valid Ed25519Program instruction for the transaction (1.5445ms)
✔ spinbattles (77.450834ms)
ℹ tests 6
ℹ suites 1
ℹ pass 6
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 394.10125
```
### frontend npm run build run
```
yy@yys-MacBook-Pro frontend % npm run build

> spinbattles-assessment-frontend@0.1.0 build
> next build

   ▲ Next.js 15.5.19

   Creating an optimized production build ...
 ✓ Compiled successfully in 2.2s
 ✓ Linting and checking validity of types    
 ✓ Collecting page data    
 ✓ Generating static pages (4/4)
 ✓ Collecting build traces    
 ✓ Finalizing page optimization    

Route (app)                                 Size  First Load JS    
┌ ○ /                                    3.95 kB         106 kB
└ ○ /_not-found                            996 B         103 kB
+ First Load JS shared by all             102 kB
  ├ chunks/255-98a0bdaa30757bda.js       46.2 kB
  ├ chunks/4bd1b696-c023c6e3521b1417.js  54.2 kB
  └ other shared chunks (total)           1.9 kB


○  (Static)  prerendered as static content
```
