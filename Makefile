.DEFAULT_GOAL := help

.PHONY: help setup migrate seed seeded dev backup check build start

help:
	@printf '%s\n' \
	  'make setup    Install dependency dan buat .env.local jika belum ada' \
	  'make migrate  Terapkan migration SQLite' \
	  'make seed     Migrasi lalu isi undangan demo dan salin gambar ke data/assets' \
	  'make seeded   Migrasi → seed → dev server' \
	  'make dev      Dev server tanpa mengulang seed' \
	  'make backup   Backup SQLite yang konsisten' \
	  'make check    Typecheck, test, dan build berurutan' \
	  'make build    Build produksi lokal' \
	  'make start    Jalankan hasil build produksi lokal' \
	  'Panduan: readme-howto.md'

setup:
	npm ci
	@if [ ! -e .env.local ]; then (umask 077; cp .env.example .env.local); fi
	@printf '%s\n' 'Isi ADMIN_EMAIL di .env.local sebelum make seeded.'

migrate:
	npm run db:migrate

seed: migrate
	npm run db:seed

# Recursive targets keep the flow sequential even with make -j.
seeded:
	$(MAKE) seed
	$(MAKE) dev

dev:
	npm run dev

backup:
	npm run db:backup

check:
	npm run typecheck
	npm test
	npm run build

build:
	npm run build

start:
	npm run start
