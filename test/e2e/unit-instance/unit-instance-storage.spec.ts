import {HttpStatus, INestApplication} from '@nestjs/common';
import {DateTime} from 'luxon';

import {RuntimeConfig} from '@warp-core/core/config/runtime.config';
import {BuildingRoleEnum} from '@warp-core/database/enum/building-role.enum';
import {BuildingBlueprintGlobalRepository} from '@warp-core/database/repository/building-blueprint-global.repository';
import {requestGraphQL} from '@warp-core/test/e2e/utils/graphql-request-test';
import {GraphqlRequestTest} from '@warp-core/test/e2e/utils/graphql-request-test/graphql-request-test';
import {createNestApplicationE2E} from '@warp-core/test/e2e/utils/setup-tests';

describe('Unit storage counts into habitat warehouse', () => {
	let app: INestApplication;
	let requestTest: GraphqlRequestTest;

	function moveTimeForward(): void {
		jest
			.useFakeTimers()
			.setSystemTime(DateTime.now().plus({minutes: 10}).toJSDate());
	}

	async function getResources(): Promise<unknown[]> {
		const response = await requestTest
			.query({
				root: 'resource_getAll',
				fields: {fields: ['id', 'currentAmount']},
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
				id: 'tank_hangar',
				role: BuildingRoleEnum.UNIT_PRODUCTION,
				name: 'Tank hangar',
				buildingDetailsAtCertainLevel: [
					{
						details: {level: 1, timeToUpdateInSeconds: 10},
						capabilities: {
							construction: {
								buildableUnits: [{unitBlueprintId: 'light_tank'}],
							},
						},
					},
				],
			} as never),
		);

		const config = app.get(RuntimeConfig);
		config.habitat.onStart.resources = [{id: 'wood', amount: 40}];
		config.habitat.onStart.buildings = [
			{id: 'warehouse', localBuildingZoneId: 1, level: 1},
			{id: 'lumber_mill', localBuildingZoneId: 2, level: 1},
			// required by light_tank
			{id: 'train_factory', localBuildingZoneId: 3, level: 1},
			// can build light_tank
			{id: 'tank_hangar', localBuildingZoneId: 4, level: 1},
		];

		return requestTest.registerAndAuthenticate(2);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	it('should limit resources to building storage when habitat has no units', async () => {
		moveTimeForward();

		expect(await getResources()).toHaveResourceWithValue({
			resourceId: 'wood',
			value: 100,
		});
	});

	it('should add storage of every built unit to the building storage', async () => {
		const queueResponse = await requestTest
			.mutation({
				root: 'unitQueue_add',
				operationName: 'AddUnitToQueue',
				fields: {fields: ['amount']},
				variables: {
					addToQueue: {
						type: 'AddUnitToQueueInput',
						value: {unitId: 'light_tank', amount: 2},
					},
				},
			})
			.send()
			.expect(HttpStatus.OK);
		expect(queueResponse.body.errors).toBeUndefined();

		moveTimeForward();

		// 100 from the warehouse and 10 from each of two tanks
		expect(await getResources()).toHaveResourceWithValue({
			resourceId: 'wood',
			value: 120,
		});
	});
});
