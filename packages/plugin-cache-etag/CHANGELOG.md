# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.5.9](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.8...@tinkoff/request-plugin-cache-etag@0.5.9) (2026-12-21)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.5.8](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.7...@tinkoff/request-plugin-cache-etag@0.5.8) (2026-12-16)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.5.7](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.6...@tinkoff/request-plugin-cache-etag@0.5.7) (2026-12-04)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.5.6](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.5...@tinkoff/request-plugin-cache-etag@0.5.6) (2026-11-09)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.5.5](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.4...@tinkoff/request-plugin-cache-etag@0.5.5) (2026-11-03)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.5.4](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.3...@tinkoff/request-plugin-cache-etag@0.5.4) (2026-09-04)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.5.3](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.2...@tinkoff/request-plugin-cache-etag@0.5.3) (2025-12-08)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.5.2](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.1...@tinkoff/request-plugin-cache-etag@0.5.2) (2025-10-07)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.5.1](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.5.0...@tinkoff/request-plugin-cache-etag@0.5.1) (2025-10-06)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





# [0.5.0](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.4.6...@tinkoff/request-plugin-cache-etag@0.5.0) (2025-09-19)


* feat!: remove node fetch ([7a10dd4](https://github.com/tramvaijs/request/commit/7a10dd49cf763b68ca78009fdbac8a75f65f5b0f))


### BREAKING CHANGES

* remove node-fetch, migrate on native undici





## [0.4.6](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.4.5...@tinkoff/request-plugin-cache-etag@0.4.6) (2025-09-02)


### Reverts

* Revert "feat!: remove node-fetch" ([0bf1f38](https://github.com/tramvaijs/request/commit/0bf1f38b55ed39ec3543c66c2df2d657e53df919))





## [0.4.5](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.4.4...@tinkoff/request-plugin-cache-etag@0.4.5) (2025-09-02)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.4.4](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.4.3...@tinkoff/request-plugin-cache-etag@0.4.4) (2025-04-04)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.4.3](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.4.2...@tinkoff/request-plugin-cache-etag@0.4.3) (2025-02-13)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.4.2](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.4.1...@tinkoff/request-plugin-cache-etag@0.4.2) (2024-06-18)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.4.1](https://github.com/tramvaijs/request/compare/@tinkoff/request-plugin-cache-etag@0.4.0...@tinkoff/request-plugin-cache-etag@0.4.1) (2024-01-17)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





# 0.4.0 (2023-12-06)


### Bug Fixes

* **cache-etag:** fix @tinkoff/request-plugin-protocol-http version ([036f506](https://github.com/tramvaijs/request/commit/036f506d9c5948aa89091a9034e9ba1575957187))
* extend typings ([1fcc2cb](https://github.com/tramvaijs/request/commit/1fcc2cb32597b10d788de36303507e385042fc96))


### Features

* **plugin-cache-etag:** add new plugin for caching basing on etag http-header ([#11](https://github.com/tramvaijs/request/issues/11)) ([3172d56](https://github.com/tramvaijs/request/commit/3172d56f9d36c8999d8984a004e8567d7d02cf6c))
* **protocol-http:** replace superagent with fetch (or node-fetch for node) ([353dabb](https://github.com/tramvaijs/request/commit/353dabbffebe18060f62ff2527353137e4b63a8f))
* split context.meta into context.internalMeta and context.externalMeta ([31f00e0](https://github.com/tramvaijs/request/commit/31f00e0ae14767f213a67eb2df349c9f75adcfe7))
* update lru-cache ([dc65ec9](https://github.com/tramvaijs/request/commit/dc65ec92fb185b0100d5a87f4aecadc39f2a9cd5))
* use @tramvai/build as builder to provide modern es version ([3a26224](https://github.com/tramvaijs/request/commit/3a26224221d4fc073938cf32c2f147515620c28e))





## [0.3.9](https://github.com/Tinkoff/tinkoff-request/compare/@tinkoff/request-plugin-cache-etag@0.3.8...@tinkoff/request-plugin-cache-etag@0.3.9) (2023-08-02)

**Note:** Version bump only for package @tinkoff/request-plugin-cache-etag





## [0.3.8](https://github.com/Tinkoff/tinkoff-request/compare/@tinkoff/request-plugin-cache-etag@0.3.8...@tinkoff/request-plugin-cache-etag@0.3.8) (2023-07-14)


### Bug Fixes

* **cache-etag:** fix @tinkoff/request-plugin-protocol-http version ([036f506](https://github.com/Tinkoff/tinkoff-request/commit/036f506d9c5948aa89091a9034e9ba1575957187))
* extend typings ([1fcc2cb](https://github.com/Tinkoff/tinkoff-request/commit/1fcc2cb32597b10d788de36303507e385042fc96))


### Features

* **plugin-cache-etag:** add new plugin for caching basing on etag http-header ([#11](https://github.com/Tinkoff/tinkoff-request/issues/11)) ([3172d56](https://github.com/Tinkoff/tinkoff-request/commit/3172d56f9d36c8999d8984a004e8567d7d02cf6c))
* **protocol-http:** replace superagent with fetch (or node-fetch for node) ([353dabb](https://github.com/Tinkoff/tinkoff-request/commit/353dabbffebe18060f62ff2527353137e4b63a8f))
* split context.meta into context.internalMeta and context.externalMeta ([31f00e0](https://github.com/Tinkoff/tinkoff-request/commit/31f00e0ae14767f213a67eb2df349c9f75adcfe7))
* update lru-cache ([dc65ec9](https://github.com/Tinkoff/tinkoff-request/commit/dc65ec92fb185b0100d5a87f4aecadc39f2a9cd5))
* use @tramvai/build as builder to provide modern es version ([3a26224](https://github.com/Tinkoff/tinkoff-request/commit/3a26224221d4fc073938cf32c2f147515620c28e))
