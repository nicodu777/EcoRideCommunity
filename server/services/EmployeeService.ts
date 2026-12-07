/** Comptes employés : création par l'admin et connexion. */
import bcrypt from "bcryptjs";
import type { Employee, PublicEmployee, InsertEmployee } from "@shared/schema";
import type { EmployeeRepository } from "../repositories/EmployeeRepository";
import type { EmployeeTokenService } from "../security/EmployeeTokenService";
import { AppError } from "../errors/AppError";

/** Coût bcrypt 12 : volontairement lent contre la force brute. */
const BCRYPT_ROUNDS = 12;

/** Faux hash pour que la connexion dure pareil, que l'email existe ou non. */
const DUMMY_HASH = bcrypt.hashSync("ecoride-dummy-password", BCRYPT_ROUNDS);

export function toPublicEmployee(employee: Employee): PublicEmployee {
  const { password: _hash, ...rest } = employee;
  return rest;
}

export class EmployeeService {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly tokens: EmployeeTokenService,
  ) {}

  /** Connexion employé. Même message si l'email ou le mot de passe est faux, pour ne pas dire quels comptes existent. */
  async login(email: string, password: string): Promise<{ token: string; employee: PublicEmployee }> {
    const employee = await this.employees.findByEmail(email);
    const passwordOk = await bcrypt.compare(password, employee?.password ?? DUMMY_HASH);
    if (!employee || !passwordOk || !employee.isActive) {
      throw AppError.unauthorized("Identifiants invalides");
    }
    await this.employees.touchLastLogin(employee.id);
    return { token: this.tokens.sign(employee.id), employee: toPublicEmployee(employee) };
  }

  /** US13 : l'administrateur crée un compte employé. */
  async create(adminId: number, data: InsertEmployee): Promise<PublicEmployee> {
    if (await this.employees.findByEmail(data.email)) {
      throw AppError.conflict("Un employé avec cet email existe déjà");
    }
    const employee = await this.employees.create({
      ...data,
      password: await bcrypt.hash(data.password, BCRYPT_ROUNDS), // on garde le hash, jamais le mot de passe
      phone: data.phone ?? null,
      createdBy: adminId,
    });
    return toPublicEmployee(employee);
  }

  async list(): Promise<PublicEmployee[]> {
    return (await this.employees.findAll()).map(toPublicEmployee);
  }

  async setActive(employeeId: number, isActive: boolean): Promise<PublicEmployee> {
    const employee = await this.employees.setActive(employeeId, isActive);
    if (!employee) throw AppError.notFound("Employé introuvable");
    return toPublicEmployee(employee);
  }
}
