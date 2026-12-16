import {
	Args,
	Mutation,
	Parent,
	Query,
	ResolveField,
	Resolver,
} from '@nestjs/graphql';

import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {HabitatModel} from '@warp-core/database/model/habitat.model';
import {UnitBlueprintGlobalModel} from '@warp-core/database/model/unit/unit-blueprint-global.model';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';
import {ChangeUnitNameInput} from '@warp-core/user/unit-instance/input/change-unit-name.input';
import {ChangeUnitNameValidator} from '@warp-core/user/unit-instance/input/validator/change-unit-name.validator';
import {CalculateUnitInstanceCapabilitiesService} from '@warp-core/user/unit-instance/service/calculate-unit-instance-capabilities.service';
import {ChangeUnitNameService} from '@warp-core/user/unit-instance/service/change-unit-name.service';
import {UnitInstanceService} from '@warp-core/user/unit-instance/service/unit-instance.service';

@Resolver(() => UnitInstanceModel)
export class UnitInstanceResolver {
	constructor(
		private readonly unitInstanceService: UnitInstanceService,
		private readonly calculateCapabilitiesService: CalculateUnitInstanceCapabilitiesService,
		private readonly changeUnitNameService: ChangeUnitNameService,
	) {}

	@Query(() => [UnitInstanceModel], {
		description: 'Returns all units of logged in habitat',
		name: 'unitInstance_getAll',
	})
	public allUnitInstances(): Promise<UnitInstanceModel[]> {
		return this.unitInstanceService.getAllForCurrentHabitat();
	}

	@Mutation(() => UnitInstanceModel, {
		description: 'Changes name of a unit of logged in habitat',
		name: 'unitInstance_changeName',
	})
	public changeName(
		@Args('changeUnitName', ChangeUnitNameValidator)
		input: ChangeUnitNameInput,
	): Promise<UnitInstanceModel> {
		return this.changeUnitNameService.changeName(input);
	}

	@ResolveField()
	public async habitat(
		@Parent() unitInstance: UnitInstanceModel,
	): Promise<HabitatModel> {
		return unitInstance.habitat;
	}

	@ResolveField()
	public unit(
		@Parent() unitInstance: UnitInstanceModel,
	): Promise<UnitBlueprintGlobalModel> {
		return unitInstance.getUnit();
	}

	@ResolveField()
	public capabilities(
		@Parent() unitInstance: UnitInstanceModel,
	): Promise<CalculatedCapabilitiesModel> {
		return this.calculateCapabilitiesService.forUnitInstance(unitInstance);
	}
}
