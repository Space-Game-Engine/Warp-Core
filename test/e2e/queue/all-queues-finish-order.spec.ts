import {HttpStatus, INestApplication} from '@nestjs/common';
import {DateTime} from 'luxon';

import {RuntimeConfig} from '@warp-core/core/config/runtime.config';
import {BuildingRoleEnum} from '@warp-core/database/enum/building-role.enum';
import {BuildingBlueprintGlobalRepository} from '@warp-core/database/repository/building-blueprint-global.repository';
import {requestGraphQL} from '@warp-core/test/e2e/utils/graphql-request-test';
import {GraphqlRequestTest} from '@warp-core/test/e2e/utils/graphql-request-test/graphql-request-test';
import {createNestApplicationE2E} from '@warp-core/test/e2e/utils/setup-tests';

describe('Queues are resolved in order of finish time', () => {
	let app: INestApplication;
	let requestTest: GraphqlRequestTest;

	function setTime(time: Date, secondsAfter: number): void {
		jest
			.useFakeTimers()
			.setSystemTime(
				DateTime.fromJSDate(time).plus({second: secondsAfter}).toJSDate(),
			);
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
		config.habitat.onStart.resources = [
			{id: 'wood', amount: 100},
			{id: 'stone_granite', amount: 60},
		];
		config.habitat.onStart.buildings = [
			{id: 'warehouse', localBuildingZoneId: 1, level: 1},
			{id: 'turret_factory', localBuildingZoneId: 2, level: 1},
		];

		return requestTest.registerAndAuthenticate(2);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('should resolve finished unit and building together when both produce the same resource', async () => {
		const startTime = new Date();

		// finishes after 45 seconds
		const unitResponse = await requestTest
			.mutation({
				root: 'unitQueue_add',
				operationName: 'AddUnitToQueue',
				fields: {fields: ['endTime']},
				variables: {
					addToQueue: {
						type: 'AddUnitToQueueInput',
						value: {unitId: 'gun_turret', amount: 1},
					},
				},
			})
			.send()
			.expect(HttpStatus.OK);
		expect(unitResponse.body.errors).toBeUndefined();

		// finishes after 40 + 10 seconds, so after the unit
		setTime(startTime, 40);
		const buildingResponse = await requestTest
			.mutation({
				root: 'buildingQueue_add',
				operationName: 'AddToQueue',
				fields: {fields: ['endTime']},
				variables: {
					addToQueue: {
						type: 'AddToQueueInput',
						value: {
							buildingId: 'coal_mine',
							localBuildingZoneId: 3,
							endLevel: 1,
						},
					},
				},
			})
			.send()
			.expect(HttpStatus.OK);
		expect(buildingResponse.body.errors).toBeUndefined();

		setTime(startTime, 60);

		const resourcesResponse = await requestTest
			.query({
				root: 'resource_getAll',
				fields: {fields: ['id', 'productionRate']},
			})
			.send()
			.expect(HttpStatus.OK);
		expect(resourcesResponse.body.errors).toBeUndefined();

		// 1 coal per second from the mine and 1 per 10 seconds from the turret
		expect(resourcesResponse.body.data.resource_getAll).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					id: 'coal',
					productionRate: expect.closeTo(1.1),
				}),
			]),
		);

		const unitsResponse = await requestTest
			.query({root: 'unitInstance_getAll', fields: {fields: ['id']}})
			.send()
			.expect(HttpStatus.OK);
		expect(unitsResponse.body.data.unitInstance_getAll).toHaveLength(1);
	}, 30000);
});
