# 08a DESIGN

Drafted at plan time; completed in Stage A.

## Current state

All modules are finished; `src/hair` has run only against the vendored r175.

## Interfaces

`src/hair/README.md`: one complete example, the config table, the public functions, how to use another head.

## Files to change

| path | change | requirement |
|---|---|---|
| `src/hair/README.md` | new | R26 |
| `src/hair/*` | only fixes that the fresh project reveals | R26 |

## Approach

1. Create an empty Vite project outside the repository, `npm i three vite`, copy `src/hair`, paste the README example.
2. Build it, serve it and capture it with `shot http://localhost:<port>/`.
3. Repeat every check on the finished page in this repository.

Rejected: publishing a package (not asked for).

## Likely blockers

- three has moved shader chunks or shadow code since r175: use the engine's own light loop and depth material instead of copies.
