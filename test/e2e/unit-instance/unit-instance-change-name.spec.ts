import {HttpStatus, INestApplication} from '@nestjs/common';
import {DateTime} from 'luxon';
import supertest from 'supertest';

import {RuntimeConfig} from '@warp-core/core/config/runtime.config';
import {BuildingRoleEnum} from '@warp-core/database/enum/building-role.enum';
import {BuildingBlueprintGlobalRepository} from '@warp-core/database/repository/building-blueprint-global.repository';
import {requestGraphQL} from '@warp-core/test/e2e/utils/graphql-request-test';
import {GraphqlRequestTest} from '@warp-core/test/e2e/utils/graphql-request-test/graphql-request-test';
import {createNestApplicationE2E} from '@warp-core/test/e2e/utils/setup-tests';

describe('Unit instance change name', () => {
	let app: INestApplication;
	let requestTest: GraphqlRequestTest;
	let config: RuntimeConfig;

	function addUnitToQueueRequest(
		unitId: string,
		amount: number,
	): supertest.Test {
		return requestTest
			.mutation({
				root: 'unitQueue_add',
				operationName: 'AddUnitToQueue',
				fields: {
					fields: ['amount', 'isConsumed', 'startTime', 'endTime'],
					costs: {fields: ['cost'], resource: {fields: ['id']}},
				},
				variables: {
					addToQueue: {
						type: 'AddUnitToQueueInput',
						value: {unitId, amount},
					},
				},
			})
			.send();
	}

	beforeEach(async () => {
		app = await createNestApplicationE2E();
		requestTest = requestGraphQL(app.getHttpServer());

		// repository.create() is required to persist lazy relations
		const buildingRepository = app.get(BuildingBlueprintGlobalRepository);
		await buildingRepository.save(
			buildingRepository.create({
				id: 'barracks',
				role: BuildingRoleEnum.UNIT_PRODUCTION,
				name: 'Barracks',
				buildingDetailsAtCertainLevel: [
					{
						details: {level: 1, timeToUpdateInSeconds: 10},
						capabilities: {
							construction: {
								buildableUnits: [{unitBlueprintId: 'engineer'}],
							},
						},
					},
				],
			} as never),
		);

		config = app.get(RuntimeConfig);
		config.habitat.unitQueue.maxElementsInQueue = 2;
		config.habitat.onStart.resources.push({id: 'stone_granite', amount: 20});
		config.habitat.onStart.buildings.push({
			id: 'barracks',
			localBuildingZoneId: 3,
			level: 1,
		});

		return requestTest.registerAndAuthenticate(2);
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	function changeUnitNameRequest(
		unitInstanceId: number,
		name: string,
	): supertest.Test {
		return requestTest
			.mutation({
				root: 'unitInstance_changeName',
				operationName: 'ChangeUnitName',
				fields: {fields: ['id', 'customName']},
				variables: {
					changeUnitName: {
						type: 'ChangeUnitNameInput',
						value: {unitInstanceId, name},
					},
				},
			})
			.send();
	}

	async function buildSingleEngineer(): Promise<number> {
		await addUnitToQueueRequest('engineer', 1).expect(HttpStatus.OK);
		jest
			.useFakeTimers()
			.setSystemTime(DateTime.now().plus({minutes: 10}).toJSDate());
		await requestTest
			.query({root: 'unitQueue_getAll', fields: {fields: ['amount']}})
			.send()
			.expect(HttpStatus.OK);

		const response = await requestTest
			.query({root: 'unitInstance_getAll', fields: {fields: ['id']}})
			.send()
			.expect(HttpStatus.OK);

		return Number(response.body.data.unitInstance_getAll[0].id);
	}

	it('should change name of the unit when it belongs to habitat', async () => {
		const unitInstanceId = await buildSingleEngineer();

		const response = await changeUnitNameRequest(unitInstanceId, 'Bob');

		expect(response.body.errors).toBeUndefined();
		expect(response.body.data.unitInstance_changeName.customName).toEqual(
			'Bob',
		);

		const unitsResponse = await requestTest
			.query({
				root: 'unitInstance_getAll',
				fields: {fields: ['customName', 'currentHP']},
			})
			.send()
			.expect(HttpStatus.OK);
		expect(unitsResponse.body.data.unitInstance_getAll).toEqual([
			{customName: 'Bob', currentHP: 40},
		]);
	});

	it('should not change name of the unit when name is empty', async () => {
		const unitInstanceId = await buildSingleEngineer();

		const response = await changeUnitNameRequest(unitInstanceId, ' ');

		expect(response.body.errors[0].message).toBe('Validation failed');
	});

	it('should not change name when unit does not exist', async () => {
		const response = await changeUnitNameRequest(999, 'Bob');

		expect(response.body.errors[0].message).toBe('Unit not found');
	});

	it('should not change name of a unit that belongs to another habitat', async () => {
		const unitInstanceId = await buildSingleEngineer();
		await requestTest.registerAndAuthenticate(3);

		const response = await changeUnitNameRequest(unitInstanceId, 'Bob');

		expect(response.body.errors[0].message).toBe('Unit not found');
	});
});
