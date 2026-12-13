<script lang="ts">
	import { page } from '$app/state';
	import { categoryPath, formatPrice, productPath } from '#lib/catalog';
	import { productArt } from '#lib/product-art';
	import { productName } from '#lib/i18n-catalog';
	import type { PageData } from './$types';
	import { PUBLIC_FESTIVE } from '$app/env/public';
	import NewYearCollection from '#lib/components/NewYearCollection.svelte';
	import { isFestive, parseFestiveMode } from '#lib/season';

	let { data }: { data: PageData } = $props();

	const heroArt = '/mockups/dead-inside.png';
	const festive = isFestive(new Date(), parseFestiveMode(PUBLIC_FESTIVE));
</script>

<svelte:head>
	<title>Дизайнер — створи річ зі своїм принтом</title>
	<meta
		name="description"
		content="Конструктор персоналізованих футболок, худі, чашок і постерів. Доставка Новою Поштою, оплата карткою."
	/>
	<link rel="canonical" href={new URL('/', page.url.origin).href} />
</svelte:head>

<main id="main">
	<div class="container">
		<section class="hero" aria-labelledby="hero-title">
			<div>
				<span class="badge badge-on-accent">
					Друк на вимогу
				</span>
				<h1 id="hero-title">Створи річ зі своїм принтом</h1>
				<p>
					Обери товар, додай зображення або текст у конструкторі й замов пілотний зразок.
					Ми друкуємо на футболках, худі, чашках і постерах.
				</p>
				<div class="hero-actions">
					<a class="btn" href="/catalog">Перейти до каталогу</a>
					<a class="btn btn-secondary" href="#how">Як це працює</a>
				</div>
			</div>
			<div class="hero-art">
				<img src={heroArt} alt="Футболка з принтом" width="640" height="800" />
			</div>
		</section>

		<section class="trust-strip" aria-label="Переваги">
			<div class="trust-item"><strong>300 DPI</strong><span>перевірка якості друку</span></div>
			<div class="trust-item"><strong>1–3 дні</strong><span>доставка Новою Поштою</span></div>
			<div class="trust-item"><strong>Оплата карткою</strong><span>дані не проходять через сервер</span></div>
			<div class="trust-item"><strong>Підтримка</strong><span>допоможемо з макетом</span></div>
		</section>

		{#if data.categories.length > 0}
			<section class="section" aria-labelledby="categories-title">
				<div class="section-head">
					<h2 id="categories-title">Категорії</h2>
					<a class="btn btn-ghost btn-sm" href="/catalog">Усі товари →</a>
				</div>
				<ul class="chips">
					{#each data.categories as category (category.id)}
						<li>
							<a class="chip" href={categoryPath(category)}>{category.name}</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<section class="section" aria-labelledby="popular-title">
			<div class="section-head">
				<div>
					<h2 id="popular-title">Популярні товари</h2>
					<p class="muted">Свіжі надходження та хіти каталогу.</p>
				</div>
				<a class="btn btn-secondary btn-sm" href="/catalog">Дивитися всі</a>
			</div>

			{#if data.products.items.length === 0}
				<div class="empty-state">
					<p>Товарів поки немає.</p>
					<a class="btn" href="/catalog">Оновити каталог</a>
				</div>
			{:else}
				<ul class="product-grid">
					{#each data.products.items as product (product.id)}
						<li>
							<a class="product-card" href={productPath(product)}>
								<div class="product-card-media">
									<img
										src={product.coverImageUrl ?? productArt(product)}
										alt={productName(product)}
										loading="lazy"
										width="600"
										height="600"
									/>
								</div>
								<div class="product-card-body">
									{#if product.category}
										<span class="product-card-category">{product.category.name}</span>
									{/if}
									<span class="product-card-name">{productName(product)}</span>
									<span class="product-card-price">
										{formatPrice(product.basePriceMinor, product.currency)}
									</span>
								</div>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		{#if festive}
			<NewYearCollection products={data.products.items} holiday={data.holiday} />
		{/if}

		<section class="section" id="how" aria-labelledby="how-title">
			<div class="section-head">
				<h2 id="how-title">Як це працює</h2>
			</div>
			<div class="trust-strip">
				<div class="trust-item"><strong>1. Обери товар</strong><span>каталог і варіанти кольору</span></div>
				<div class="trust-item"><strong>2. Додай дизайн</strong><span>зображення, текст, DPI-перевірка</span></div>
				<div class="trust-item"><strong>3. Оформи</strong><span>доставка Новою Поштою й оплата</span></div>
				<div class="trust-item"><strong>4. Отримай</strong><span>друк і відправлення 1–3 дні</span></div>
			</div>
		</section>

		<section class="section card" style="display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; justify-content: space-between">
			<div>
				<h2 style="margin-bottom: 0.35rem">Готовий до власного принта?</h2>
				<p class="muted" style="margin: 0">Почни з каталогу — конструктор відкриється на картці товару.</p>
			</div>
			<a class="btn" href="/catalog">Обрати товар</a>
		</section>
	</div>
</main>
