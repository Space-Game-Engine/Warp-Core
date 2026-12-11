import {CalculatedCapabilitiesModel} from '@warp-core/database/model/capability/calculated-capabilities.model';
import {UnitInstanceModel} from '@warp-core/database/model/unit/unit-instance.model';

export type UnitInstanceCapabilities = {
	unitInstance: UnitInstanceModel;
	capabilities: CalculatedCapabilitiesModel;
};
