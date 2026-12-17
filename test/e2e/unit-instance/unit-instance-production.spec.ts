import {HttpStatus, INestApplication} from '@nestjs/common';
import {DateTime} from 'luxon';

import {RuntimeConfig} from '@warp-core/core/config/runtime.config';
import {BuildingRoleEnum} from '@warp-core/database/enum/building-role.enum';
import {BuildingBlueprintGlobalRepository} from '@warp-core/database/repository/building-blueprint-global.repository';
import {requestGraphQL} from '@warp-core/test/e2e/utils/graphql-request-test';
import {GraphqlRequestTest} from '@warp-core/test/e2e/utils/graphql-request-test/graphql-request-test';
import {createNestApplicationE2E} from '@warp-core/test/e2e/utils/setup-tests';

describe('Units produce resources', () => {
	let app: INestApplication;
	let requestTest: GraphqlRequestTest;

	async function buildTurrets(amount: number): Promise<Date> {
		const response = await requestTest
			.mutation({
				root: 'unitQueue_add',
				operationName: 'AddUnitToQueue',
				fields: {fields: ['endTime']},
				variables: {
					addToQueue: {
						type: 'AddUnitToQueueInput',
						value: {unitId: 'gun_turret', amount},
					},
				},
			})
			.send()
			.expect(HttpStatus.OK);
		expect(response.body.errors).toBeUndefined();

		return new Date(response.body.data.unitQueue_add.endTime);
	}

	function setTime(endTime: Date, secondsAfter: number): void {
		jest
			.useFakeTimers()
			.setSystemTime(
				DateTime.fromJSDate(endTime).plus({second: secondsAfter}).toJSDate(),
			);
	}

	async function getResources(): Promise<unknown[]> {
		const response = await requestTest
			.query({
				root: 'resource_getAll',
				fields: {fields: ['id', 'currentAmount', 'productionRate']},
			})
			.send()
			.expect(HttpStatus.OK);

		expect(response.body.errors).toBeUndefined();

		return response.body.data.resource_getAll;
	}

	beforeEach(async () => {
		app = await createNestApplicationE2E();
		requestTest = requestGraphQL(app.getHttpServer());

		// repository.create() is required to persist lazy relations
		const buildingRepository = app.get(BuildingBlueprintGlobalRepository);
		await buildingRepository.save(
			buildingRepository.create({
				id: 'turret_factory',
				role: BuildingRoleEnum.UNIT_PRODUCTION,
				name: 'Turret factory',
				buildingDetailsAtCertainLevel: [
					{
						details: {level: 1, timeToUpdateInSeconds: 10},
						capabilities: {
							construction: {
								buildableUnits: [{unitBlueprintId: 'gun_turret'}],
							},
						},
					},
				],
			} as never),
		);

		const config = app.get(RuntimeConfig);
		config.habitat.onStart.resources = [{id: 'stone_granite', amount: 60}];
		config.habitat.onStart.buildings = [
			{id: 'warehouse', localBuildingZoneId: 1, level: 1},
			{id: 'turret_factory', localBuildingZoneId: 2, level: 1},
		];

		return requestTest.registerAndAuthenticate(2);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('should produce resources from the moment units are built', async () => {
		const endTime = await buildTurrets(3);

		setTime(endTime, 200);

		// each turret produces 1 coal per 10 seconds
		expect(await getResources()).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: 'coal',
					currentAmount: 60,
					productionRate: expect.closeTo(0.3),
				}),
			]),
		);
	});

	it('should limit produced resources to the storage', async () => {
		const endTime = await buildTurrets(3);

		setTime(endTime, 1800);

		expect(await getResources()).toHaveResourceWithValue({
			resourceId: 'coal',
			value: 100,
		});
	});

	it('should not count production twice when more units are built in a habitat that already produces', async () => {
		const firstEndTime = await buildTurrets(1);
		setTime(firstEndTime, 100);
		const secondEndTime = await buildTurrets(1);
		setTime(secondEndTime, 100);

		// 0.1 per second for 145 seconds (100 + 45 of the second build),
		// then 0.2 per second for 100 seconds: 34.5, rounded to 35
		expect(await getResources()).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: 'coal',
					currentAmount: 35,
					productionRate: expect.closeTo(0.2),
				}),
			]),
		);
	}, 30000);
});
