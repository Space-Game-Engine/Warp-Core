import {Test, TestingModule} from '@nestjs/testing';
import {when} from 'jest-when';

import {AuthorizedHabitatModel} from '@warp-core/auth';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
import {UnitInstanceRepository} from '@warp-core/database/repository/unit-instance.repository';
import {prepareRepositoryMock} from '@warp-core/test/database/repository/prepare-repository-mock';
import {UnitInstanceNotFoundException} from '@warp-core/user/unit-instance/exception/unit-instance-not-found.exception';
import {ChangeUnitNameService} from '@warp-core/user/unit-instance/service/change-unit-name.service';

jest.mock('@warp-core/database/repository/unit-instance.repository');
jest.mock('@warp-core/auth/payload/model/habitat.model');

describe('Change unit name service', () => {
	let changeUnitNameService: ChangeUnitNameService;
	let unitInstanceRepository: jest.Mocked<UnitInstanceRepository>;

	beforeAll(() => {
		prepareRepositoryMock(UnitInstanceRepository);
	});

	beforeEach(async () => {
		jest.clearAllMocks();

		const module: TestingModule = await Test.createTestingModule({
			providers: [
				ChangeUnitNameService,
				UnitInstanceRepository,
				AuthorizedHabitatModel,
			],
		}).compile();

		changeUnitNameService = module.get(ChangeUnitNameService);
		unitInstanceRepository = module.get(UnitInstanceRepository);
		module.get(AuthorizedHabitatModel).id = 5;
	});

	describe('changeName', () => {
		it('should save trimmed name when unit belongs to logged in habitat', async () => {
			const unitInstance = {id: 1} as UnitInstanceModel;
			when(unitInstanceRepository.getSingleUnitInstanceForHabitat)
				.expectCalledWith(1, 5)
				.mockResolvedValueOnce(unitInstance);
			unitInstanceRepository.save.mockResolvedValueOnce(unitInstance);

			await changeUnitNameService.changeName({
				unitInstanceId: 1,
				name: ' Rex ',
			});

			expect(unitInstanceRepository.save).toHaveBeenCalledWith({
				id: 1,
				customName: 'Rex',
			});
			expect(unitInstanceRepository.commitTransaction).toHaveBeenCalled();
		});

		it('should throw error when unit is not found in logged in habitat', async () => {
			unitInstanceRepository.getSingleUnitInstanceForHabitat.mockResolvedValueOnce(
				null,
			);

			await expect(
				changeUnitNameService.changeName({unitInstanceId: 1, name: 'Rex'}),
			).rejects.toThrow(UnitInstanceNotFoundException);
			expect(unitInstanceRepository.save).not.toHaveBeenCalled();
		});

		it('should rollback transaction when saving fails', async () => {
			unitInstanceRepository.getSingleUnitInstanceForHabitat.mockResolvedValueOnce(
				{id: 1} as UnitInstanceModel,
			);
			unitInstanceRepository.save.mockRejectedValueOnce(new Error('failed'));

			await expect(
				changeUnitNameService.changeName({unitInstanceId: 1, name: 'Rex'}),
			).rejects.toThrow('failed');
			expect(unitInstanceRepository.rollbackTransaction).toHaveBeenCalled();
		});
	});
});
