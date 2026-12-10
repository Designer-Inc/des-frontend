<script lang="ts">
	import { api } from '#lib/api';
	import { ROLE_LABELS, STATUS_LABELS, type AdminUser, type AdminUserList } from '#lib/admin';
	import type { UserRole } from '#lib/auth';
	import Pager from '#lib/components/Pager.svelte';
	import ReasonForm from '#lib/components/ReasonForm.svelte';
	import StaffPage from '#lib/components/StaffPage.svelte';
	import { formatDate } from '#lib/orders';
	import { session } from '#lib/session.svelte';
	import { errorText, queryString } from '#lib/staff';
	import { onMount } from 'svelte';

	const ROLES: UserRole[] = ['customer', 'moderator', 'admin', 'super_admin'];

	let q = $state('');
	let role = $state('');
	let status = $state('');
	let page = $state(1);
	let list = $state<AdminUserList | null>(null);
	let loading = $state(true);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let blocking = $state<string | null>(null);
	let busyId = $state<string | null>(null);

	async function load(): Promise<void> {
		loading = true;
		error = null;
		try {
			list = await api<AdminUserList>(`/admin/users${queryString({ q: q.trim(), role, status, page, limit: 20 })}`);
		} catch (cause) {
			error = errorText(cause, 'Не вдалося завантажити користувачів');
			list = null;
		} finally {
			loading = false;
		}
	}

	onMount(() => {
		void load();
	});

	function search(event: SubmitEvent): void {
		event.preventDefault();
		page = 1;
		void load();
	}

	async function patch(user: AdminUser, body: Record<string, string>, done: string): Promise<void> {
		busyId = user.id;
		error = null;
		notice = null;
		try {
			await api<AdminUser>(`/admin/users/${user.id}`, { method: 'PATCH', body: JSON.stringify(body) });
			blocking = null;
			notice = `${user.fullName}: ${done}`;
			await load();
		} catch (cause) {
			error = errorText(cause, 'Не вдалося зберегти зміни');
			// Перечитуємо список, щоб select ролі не показував значення, яке сервер не прийняв.
			await load();
		} finally {
			busyId = null;
		}
	}

	function changeRole(user: AdminUser, next: string): void {
		if (next === user.role) return;
		void patch(user, { role: next }, `роль змінено на «${ROLE_LABELS[next as UserRole]}»`);
	}
</script>

<StaffPage area="admin" title="Користувачі" lead="Пошук, ролі та блокування. Усі зміни потрапляють у журнал дій.">
	<form class="filters-row" onsubmit={search}>
		<label class="field">
			Пошук
			<input bind:value={q} type="search" placeholder="Імʼя або email" />
		</label>
		<label class="field">
			Роль
			<select bind:value={role}>
				<option value="">Усі</option>
				{#each ROLES as item (item)}
					<option value={item}>{ROLE_LABELS[item]}</option>
				{/each}
			</select>
		</label>
		<label class="field">
			Статус
			<select bind:value={status}>
				<option value="">Усі</option>
				<option value="active">Активні</option>
				<option value="blocked">Заблоковані</option>
				<option value="pending">Очікують підтвердження</option>
			</select>
		</label>
		<button class="btn" type="submit">Застосувати</button>
	</form>

	{#if notice}<p class="notice" role="status">{notice}</p>{/if}
	{#if error}<p class="notice notice-error" role="alert">{error}</p>{/if}

	{#if loading && !list}
		<p class="muted">Завантажуємо…</p>
	{:else if !list || list.items.length === 0}
		<div class="empty-state"><p>Користувачів не знайдено.</p></div>
	{:else}
		<div class="table-wrap">
			<table>
				<thead>
					<tr>
						<th>Користувач</th>
						<th>Роль</th>
						<th>Статус</th>
						<th>Замовлень</th>
						<th>Дизайнів</th>
						<th>Реєстрація</th>
						<th></th>
					</tr>
				</thead>
				<tbody>
					{#each list.items as user (user.id)}
						{@const own = user.id === session.user?.id}
						<tr>
							<td>
								<strong>{user.fullName}</strong>
								<div class="muted small">{user.email}</div>
								{#if user.companyProfile}<div class="muted small">{user.companyProfile.companyName}</div>{/if}
							</td>
							<td>
								<select
									class="select select-sm"
									aria-label={`Роль: ${user.fullName}`}
									value={user.role}
									disabled={busyId === user.id || own}
									title={own ? 'Свою роль змінити не можна' : undefined}
									onchange={(event) => changeRole(user, event.currentTarget.value)}
								>
									{#each ROLES as item (item)}
										<option value={item}>{ROLE_LABELS[item]}</option>
									{/each}
								</select>
							</td>
							<td>
								<span class={`badge ${user.status === 'blocked' ? 'badge-error' : user.status === 'active' ? 'badge-success' : ''}`}>
									{STATUS_LABELS[user.status] ?? user.status}
								</span>
							</td>
							<td>{user.ordersCount ?? 0}</td>
							<td>{user.designsCount ?? 0}</td>
							<td>{user.createdAt ? formatDate(user.createdAt) : '—'}</td>
							<td class="row-actions">
								{#if user.status === 'blocked'}
									<button
										class="btn btn-secondary btn-sm"
										type="button"
										disabled={busyId === user.id}
										onclick={() => void patch(user, { status: 'active' }, 'розблоковано')}
									>
										Розблокувати
									</button>
								{:else if user.status === 'active' && !own}
									<button class="btn btn-secondary btn-sm" type="button" disabled={busyId === user.id} onclick={() => (blocking = user.id)}>
										Заблокувати…
									</button>
								{/if}
							</td>
						</tr>
						{#if blocking === user.id}
							<tr>
								<td colspan="7">
									<ReasonForm
										label={`Причина блокування (${user.fullName})`}
										submitLabel="Заблокувати"
										busy={busyId === user.id}
										onsubmit={(reason) => void patch(user, { status: 'blocked', reason }, 'заблоковано')}
										oncancel={() => (blocking = null)}
									/>
								</td>
							</tr>
						{/if}
					{/each}
				</tbody>
			</table>
		</div>

		<Pager
			meta={list}
			onpage={(next) => {
				page = next;
				void load();
			}}
		/>
	{/if}
</StaffPage>
