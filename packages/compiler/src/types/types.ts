/**
 * Internal type representations for Truescript
 * Uses Hindley-Milner style types with extensions for effects
 */

/**
 * Base type interface
 */
export interface BaseType {
  kind: string;
}

/**
 * All possible types
 */
export type Type =
  | PrimitiveType
  | TypeVariable
  | FunctionType
  | ArrayType
  | TupleType
  | ObjectType
  | UnionType
  | EffectType
  | NeverType
  | UnknownType;

/**
 * Primitive types
 */
export type PrimitiveKind = 'Number' | 'String' | 'Boolean' | 'Undefined';

export interface PrimitiveType extends BaseType {
  kind: 'Primitive';
  name: PrimitiveKind;
}

/**
 * Type variable (for polymorphism)
 */
export interface TypeVariable extends BaseType {
  kind: 'TypeVariable';
  id: number;
  name: string;
  constraint?: Type;
}

/**
 * Function type
 */
export interface FunctionType extends BaseType {
  kind: 'Function';
  typeParameters: TypeVariable[];
  parameters: ParameterInfo[];
  returnType: Type;
  isEffectful: boolean;
}

export interface ParameterInfo {
  name: string;
  type: Type;
  optional: boolean;
  defaultValue?: boolean; // Has default value
}

/**
 * Array type
 */
export interface ArrayType extends BaseType {
  kind: 'Array';
  elementType: Type;
}

/**
 * Tuple type
 */
export interface TupleType extends BaseType {
  kind: 'Tuple';
  elements: Type[];
}

/**
 * Object type (structural)
 */
export interface ObjectType extends BaseType {
  kind: 'Object';
  properties: Map<string, PropertyInfo>;
  isDistinct?: string; // Nominal type identifier
}

export interface PropertyInfo {
  type: Type;
  optional: boolean;
  readonly: boolean;
}

/**
 * Union type
 */
export interface UnionType extends BaseType {
  kind: 'Union';
  types: Type[];
}

/**
 * Effect type: Effect<A, E?, R?>
 */
export interface EffectType extends BaseType {
  kind: 'Effect';
  successType: Type;
  errorType?: Type;
  requirementType?: Type;
}

/**
 * Never type (bottom type)
 */
export interface NeverType extends BaseType {
  kind: 'Never';
}

/**
 * Unknown type (top type for inference)
 */
export interface UnknownType extends BaseType {
  kind: 'Unknown';
}

// ============================================================================
// Type Constructors
// ============================================================================

let typeVarCounter = 0;

export function resetTypeVarCounter(): void {
  typeVarCounter = 0;
}

export function createTypeVar(name?: string): TypeVariable {
  const id = typeVarCounter++;
  return {
    kind: 'TypeVariable',
    id,
    name: name ?? `T${id}`,
  };
}

export function createPrimitive(name: PrimitiveKind): PrimitiveType {
  return { kind: 'Primitive', name };
}

export function createFunction(
  parameters: ParameterInfo[],
  returnType: Type,
  isEffectful: boolean = false,
  typeParameters: TypeVariable[] = []
): FunctionType {
  return {
    kind: 'Function',
    typeParameters,
    parameters,
    returnType,
    isEffectful,
  };
}

export function createArray(elementType: Type): ArrayType {
  return { kind: 'Array', elementType };
}

export function createTuple(elements: Type[]): TupleType {
  return { kind: 'Tuple', elements };
}

export function createObject(
  properties: Map<string, PropertyInfo>,
  isDistinct?: string
): ObjectType {
  return { kind: 'Object', properties, isDistinct };
}

export function createUnion(types: Type[]): Type {
  // Flatten nested unions
  const flatTypes: Type[] = [];
  for (const t of types) {
    if (t.kind === 'Union') {
      flatTypes.push(...t.types);
    } else {
      flatTypes.push(t);
    }
  }

  // Remove duplicates
  const unique = removeDuplicateTypes(flatTypes);

  if (unique.length === 0) {
    return NEVER_TYPE;
  }
  if (unique.length === 1) {
    return unique[0]!;
  }

  return { kind: 'Union', types: unique };
}

export function createEffect(
  successType: Type = UNDEFINED_TYPE,
  errorType?: Type,
  requirementType?: Type
): EffectType {
  return {
    kind: 'Effect',
    successType,
    errorType,
    requirementType,
  };
}

// ============================================================================
// Built-in Types
// ============================================================================

export const NUMBER_TYPE = createPrimitive('Number');
export const STRING_TYPE = createPrimitive('String');
export const BOOLEAN_TYPE = createPrimitive('Boolean');
export const UNDEFINED_TYPE = createPrimitive('Undefined');
export const NEVER_TYPE: NeverType = { kind: 'Never' };
export const UNKNOWN_TYPE: UnknownType = { kind: 'Unknown' };

// ============================================================================
// Type Utilities
// ============================================================================

/**
 * Check if two types are equal
 */
export function typesEqual(a: Type, b: Type): boolean {
  if (a.kind !== b.kind) return false;

  switch (a.kind) {
    case 'Primitive':
      return a.name === (b as PrimitiveType).name;

    case 'TypeVariable':
      return a.id === (b as TypeVariable).id;

    case 'Function': {
      const bFunc = b as FunctionType;
      if (a.parameters.length !== bFunc.parameters.length) return false;
      if (a.isEffectful !== bFunc.isEffectful) return false;
      for (let i = 0; i < a.parameters.length; i++) {
        if (!typesEqual(a.parameters[i]!.type, bFunc.parameters[i]!.type)) return false;
      }
      return typesEqual(a.returnType, bFunc.returnType);
    }

    case 'Array':
      return typesEqual(a.elementType, (b as ArrayType).elementType);

    case 'Tuple': {
      const bTuple = b as TupleType;
      if (a.elements.length !== bTuple.elements.length) return false;
      return a.elements.every((el, i) => typesEqual(el, bTuple.elements[i]!));
    }

    case 'Object': {
      const bObj = b as ObjectType;
      if (a.isDistinct !== bObj.isDistinct) return false;
      if (a.properties.size !== bObj.properties.size) return false;
      for (const [key, prop] of a.properties) {
        const bProp = bObj.properties.get(key);
        if (!bProp) return false;
        if (!typesEqual(prop.type, bProp.type)) return false;
        if (prop.optional !== bProp.optional) return false;
      }
      return true;
    }

    case 'Union': {
      const bUnion = b as UnionType;
      if (a.types.length !== bUnion.types.length) return false;
      return a.types.every((t, i) => typesEqual(t, bUnion.types[i]!));
    }

    case 'Effect': {
      const bEffect = b as EffectType;
      if (!typesEqual(a.successType, bEffect.successType)) return false;
      if (a.errorType && bEffect.errorType) {
        if (!typesEqual(a.errorType, bEffect.errorType)) return false;
      } else if (a.errorType || bEffect.errorType) {
        return false;
      }
      if (a.requirementType && bEffect.requirementType) {
        if (!typesEqual(a.requirementType, bEffect.requirementType)) return false;
      } else if (a.requirementType || bEffect.requirementType) {
        return false;
      }
      return true;
    }

    case 'Never':
    case 'Unknown':
      return true;
  }
}

/**
 * Remove duplicate types from an array
 */
function removeDuplicateTypes(types: Type[]): Type[] {
  const result: Type[] = [];
  for (const t of types) {
    if (!result.some((r) => typesEqual(r, t))) {
      result.push(t);
    }
  }
  return result;
}

/**
 * Check if a type is assignable to another
 */
export function isAssignableTo(source: Type, target: Type): boolean {
  // Same type
  if (typesEqual(source, target)) return true;

  // Never is assignable to anything
  if (source.kind === 'Never') return true;

  // Anything is assignable to unknown
  if (target.kind === 'Unknown') return true;

  // Union handling
  if (source.kind === 'Union') {
    return source.types.every((t) => isAssignableTo(t, target));
  }
  if (target.kind === 'Union') {
    return target.types.some((t) => isAssignableTo(source, t));
  }

  // Array
  if (source.kind === 'Array' && target.kind === 'Array') {
    return isAssignableTo(source.elementType, target.elementType);
  }

  // Tuple to array
  if (source.kind === 'Tuple' && target.kind === 'Array') {
    return source.elements.every((el) => isAssignableTo(el, target.elementType));
  }

  // Object (structural typing)
  if (source.kind === 'Object' && target.kind === 'Object') {
    // Distinct types require exact match
    if (source.isDistinct || target.isDistinct) {
      return source.isDistinct === target.isDistinct;
    }

    // Structural: source must have all required properties of target
    for (const [key, targetProp] of target.properties) {
      const sourceProp = source.properties.get(key);
      if (!sourceProp) {
        if (!targetProp.optional) return false;
      } else {
        if (!isAssignableTo(sourceProp.type, targetProp.type)) return false;
      }
    }
    return true;
  }

  // Function
  if (source.kind === 'Function' && target.kind === 'Function') {
    // Contravariant parameters
    if (source.parameters.length < target.parameters.length) return false;
    for (let i = 0; i < target.parameters.length; i++) {
      if (!isAssignableTo(target.parameters[i]!.type, source.parameters[i]!.type)) {
        return false;
      }
    }
    // Covariant return
    if (!isAssignableTo(source.returnType, target.returnType)) return false;
    // Effectful functions cannot be assigned to pure
    if (source.isEffectful && !target.isEffectful) return false;
    return true;
  }

  // Effect
  if (source.kind === 'Effect' && target.kind === 'Effect') {
    if (!isAssignableTo(source.successType, target.successType)) return false;
    // Error types - if target expects specific errors, source must match
    if (target.errorType && source.errorType) {
      if (!isAssignableTo(source.errorType, target.errorType)) return false;
    }
    return true;
  }

  return false;
}

/**
 * Get string representation of a type
 */
export function typeToString(type: Type): string {
  switch (type.kind) {
    case 'Primitive':
      return type.name;

    case 'TypeVariable':
      return type.name;

    case 'Function': {
      const params = type.parameters
        .map((p) => `${p.name}${p.optional ? '?' : ''}: ${typeToString(p.type)}`)
        .join(', ');
      const effect = type.isEffectful ? 'effectful ' : '';
      return `${effect}(${params}) => ${typeToString(type.returnType)}`;
    }

    case 'Array':
      return `${typeToString(type.elementType)}[]`;

    case 'Tuple':
      return `[${type.elements.map(typeToString).join(', ')}]`;

    case 'Object': {
      const props = Array.from(type.properties.entries())
        .map(([k, v]) => `${k}${v.optional ? '?' : ''}: ${typeToString(v.type)}`)
        .join(', ');
      return `{ ${props} }`;
    }

    case 'Union':
      return type.types.map(typeToString).join(' | ');

    case 'Effect': {
      let result = `Effect<${typeToString(type.successType)}`;
      if (type.errorType) {
        result += `, ${typeToString(type.errorType)}`;
        if (type.requirementType) {
          result += `, ${typeToString(type.requirementType)}`;
        }
      }
      return result + '>';
    }

    case 'Never':
      return 'never';

    case 'Unknown':
      return 'unknown';
  }
}

/**
 * Get all free type variables in a type
 */
export function freeTypeVars(type: Type): Set<number> {
  const result = new Set<number>();

  function collect(t: Type): void {
    switch (t.kind) {
      case 'TypeVariable':
        result.add(t.id);
        break;
      case 'Function':
        // Exclude bound type parameters
        const boundIds = new Set(t.typeParameters.map((p) => p.id));
        for (const p of t.parameters) {
          const fvs = freeTypeVars(p.type);
          for (const id of fvs) {
            if (!boundIds.has(id)) result.add(id);
          }
        }
        const retFvs = freeTypeVars(t.returnType);
        for (const id of retFvs) {
          if (!boundIds.has(id)) result.add(id);
        }
        break;
      case 'Array':
        collect(t.elementType);
        break;
      case 'Tuple':
        t.elements.forEach(collect);
        break;
      case 'Object':
        for (const prop of t.properties.values()) {
          collect(prop.type);
        }
        break;
      case 'Union':
        t.types.forEach(collect);
        break;
      case 'Effect':
        collect(t.successType);
        if (t.errorType) collect(t.errorType);
        if (t.requirementType) collect(t.requirementType);
        break;
    }
  }

  collect(type);
  return result;
}

/**
 * Substitute type variables in a type
 */
export function substitute(type: Type, subst: Map<number, Type>): Type {
  switch (type.kind) {
    case 'TypeVariable': {
      const replacement = subst.get(type.id);
      if (replacement) {
        return substitute(replacement, subst);
      }
      return type;
    }

    case 'Function':
      return createFunction(
        type.parameters.map((p) => ({
          ...p,
          type: substitute(p.type, subst),
        })),
        substitute(type.returnType, subst),
        type.isEffectful,
        type.typeParameters
      );

    case 'Array':
      return createArray(substitute(type.elementType, subst));

    case 'Tuple':
      return createTuple(type.elements.map((el) => substitute(el, subst)));

    case 'Object': {
      const props = new Map<string, PropertyInfo>();
      for (const [key, prop] of type.properties) {
        props.set(key, {
          ...prop,
          type: substitute(prop.type, subst),
        });
      }
      return createObject(props, type.isDistinct);
    }

    case 'Union':
      return createUnion(type.types.map((t) => substitute(t, subst)));

    case 'Effect':
      return createEffect(
        substitute(type.successType, subst),
        type.errorType ? substitute(type.errorType, subst) : undefined,
        type.requirementType ? substitute(type.requirementType, subst) : undefined
      );

    default:
      return type;
  }
}
