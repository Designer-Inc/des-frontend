# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2026-12-11

### Added

- Public design catalog, product design strip and combined search.
- Author publish flow with metadata, rights confirmation, versions, fork and reports.
- Password reset, optional Google sign-in, avatar upload and account deletion.
- B2B brand library and sample orders.
- Editor undo/redo, autosave, text styling, layers and the 20-object guard.
- Legal pages: terms, privacy, moderation and cookies.
- Product cache headers and ETag-aware API reads.

### Fixed

- Artwork size hint now matches the 20 MB contract limit.
- Design detail is reachable from the public catalog, not only from the cabinet.

## [0.9.0] - 2026-12-10

Release candidate for the IXMD MVP. Staging only.

### Added

- Catalog with filters, product card and prices for guests.
- Email registration, sign-in and password recovery.
- Design constructor: image upload, text, size, color and preview.
- DPI warning below 150 DPI and blocking below 72 DPI.
- Cart, checkout and LiqPay payment flow.
- Idempotent payment callbacks, one order per payment.
- B2B pilot sample and volume discount scale.
- Admin area for products and manual print area.
- Health endpoint with database and version status.

### Changed

- Catalog first page loads in 1.2 s on 4G, FCP within 1.5 s.
- RLS and HTTPS enabled on staging.
- CI runs lint, typecheck, tests, Gitleaks and staging deploy.
- Pull requests are kept under 400 lines, review SLA 4 hours.
- Mobile layout verified at 360 px.

### Fixed

- Empty catalog state after filter reset (BUG-01).
- Duplicate order on repeated LiqPay callback (NFR-07).
- Selected color lost after returning from the constructor.
- Preview size on screens 1440 px and wider.
- HTTP 500 when uploading an SVG with spaces in the file name.

### Known issues

- US10 brandbook upload (.AI/.EPS) is deferred to v1.1.
- US25 print area is manual in the admin area until v1.0.0.
- PDF export is not part of v0.9.0; PNG is available.

### Security

- Gitleaks in CI, no secrets in the repository.
- Customer card data never reaches the application, LiqPay hosted page is used.
